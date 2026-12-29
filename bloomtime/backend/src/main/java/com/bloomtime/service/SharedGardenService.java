package com.bloomtime.service;

import com.bloomtime.exception.ConflictException;
import com.bloomtime.exception.GardenPermissionException;
import com.bloomtime.exception.ResourceNotFoundException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class SharedGardenService {
    private static final String SUMMARY = """
            SELECT g.id, g.name, g.description, g.visibility, m.role
            FROM gardens g LEFT JOIN garden_members m ON m.garden_id = g.id AND m.user_id = ?
            """;

    private final JdbcClient jdbc;

    public SharedGardenService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public List<Summary> discover(long userId) {
        return jdbc.sql(SUMMARY + """
                WHERE g.garden_status = 'ACTIVE'
                  AND (g.visibility = 'PUBLIC' OR (g.visibility = 'PRIVATE' AND m.user_id IS NOT NULL))
                ORDER BY CASE WHEN m.role IS NULL THEN 1 ELSE 0 END, g.name, g.id
                """).param(userId).query(Summary.class).list();
    }

    @Transactional
    public Summary create(long userId, String name, String description, Visibility visibility) {
        var key = new GeneratedKeyHolder();
        jdbc.sql("""
                INSERT INTO gardens (owner_id, map_key, name, description, visibility)
                VALUES (?, ?, ?, ?, ?)
                """).params(userId, PersonalGardenService.SHARED_NATURE, name.strip(), description.strip(), visibility.name()).update(key, "id");
        long id = key.getKey().longValue();
        addMember(id, userId, Role.OWNER);
        return summary(id, userId);
    }

    @Transactional
    public Summary update(long id, long userId, String name, String description, Visibility visibility) {
        lockSharedGarden(id);
        requireOwner(id, userId);
        jdbc.sql("UPDATE gardens SET name = ?, description = ?, visibility = ? WHERE id = ?")
                .params(name.strip(), description.strip(), visibility.name(), id).update();
        return summary(id, userId);
    }

    @Transactional
    public Summary joinPublic(long id, long userId) {
        lockSharedGarden(id);
        var garden = summary(id, userId);
        if (garden.role() != null) return garden;
        if (garden.visibility() != Visibility.PUBLIC) throw missingGarden();
        addMember(id, userId, Role.MEMBER);
        return summary(id, userId);
    }

    @Transactional(readOnly = true)
    public List<Member> members(long id, long userId) {
        requireMember(id, userId);
        return jdbc.sql("""
                SELECT u.id AS user_id, u.display_name, m.role, m.joined_at
                FROM garden_members m JOIN users u ON u.id = m.user_id
                WHERE m.garden_id = ?
                ORDER BY CASE m.role WHEN 'OWNER' THEN 0 WHEN 'ADMIN' THEN 1 ELSE 2 END, u.display_name, u.id
                """).param(id).query(Member.class).list();
    }

    @Transactional
    public void changeRole(long id, long userId, long memberId, Role role) {
        lockSharedGarden(id);
        requireOwner(id, userId);
        if (role == Role.OWNER || memberId == userId) {
            throw new ConflictException("The garden owner role cannot be changed.");
        }
        int changed = jdbc.sql("UPDATE garden_members SET role = ? WHERE garden_id = ? AND user_id = ?")
                .params(role.name(), id, memberId).update();
        if (changed == 0) throw new ResourceNotFoundException("Garden member not found.");
    }

    @Transactional
    public void removeMember(long id, long userId, long memberId) {
        lockSharedGarden(id);
        Role role = requireMember(id, userId);
        if (userId != memberId && role != Role.OWNER) throw forbidden();
        if (requireMember(id, memberId) == Role.OWNER) {
            throw new ConflictException("The garden owner cannot be removed.");
        }
        jdbc.sql("DELETE FROM garden_members WHERE garden_id = ? AND user_id = ?")
                .params(id, memberId).update();
    }

    @Transactional(readOnly = true)
    public List<Invitation> invitations(long id, long userId) {
        requireOwner(id, userId);
        return jdbc.sql("""
                SELECT code, expires_at, revoked_at, redeemed_at FROM garden_invitations
                WHERE garden_id = ? ORDER BY expires_at DESC
                """).param(id).query(Invitation.class).list();
    }

    @Transactional
    public Invitation invite(long id, long userId) {
        lockSharedGarden(id);
        requireOwner(id, userId);
        UUID code = UUID.randomUUID();
        OffsetDateTime expires = OffsetDateTime.now().plusDays(7);
        jdbc.sql("INSERT INTO garden_invitations (code, garden_id, expires_at) VALUES (?, ?, ?)")
                .params(code, id, expires).update();
        return new Invitation(code, expires, null, null);
    }

    @Transactional
    public void revoke(long id, long userId, UUID code) {
        lockSharedGarden(id);
        requireOwner(id, userId);
        jdbc.sql("""
                UPDATE garden_invitations SET revoked_at = CURRENT_TIMESTAMP
                WHERE code = ? AND garden_id = ? AND redeemed_at IS NULL AND revoked_at IS NULL
                """).params(code, id).update();
    }

    @Transactional
    public Summary redeem(long userId, UUID code) {
        long id = jdbc.sql("SELECT garden_id FROM garden_invitations WHERE code = ?")
                .param(code).query(Long.class).optional().orElseThrow(this::invalidInvitation);
        lockSharedGarden(id);
        var garden = summary(id, userId);
        if (garden.role() != null) return garden;
        int claimed = jdbc.sql("""
                UPDATE garden_invitations SET redeemed_at = CURRENT_TIMESTAMP
                WHERE code = ? AND revoked_at IS NULL AND redeemed_at IS NULL AND expires_at > CURRENT_TIMESTAMP
                """).param(code).update();
        if (claimed != 1) throw invalidInvitation();
        addMember(id, userId, Role.MEMBER);
        return summary(id, userId);
    }

    public void lockSharedGarden(long id) {
        jdbc.sql("SELECT id FROM gardens WHERE id = ? AND visibility <> 'PERSONAL' AND garden_status = 'ACTIVE' FOR UPDATE")
                .param(id).query(Long.class).optional().orElseThrow(this::missingGarden);
    }

    public Role requireMember(long id, long userId) {
        return jdbc.sql("""
                SELECT m.role FROM garden_members m JOIN gardens g ON g.id = m.garden_id
                WHERE m.garden_id = ? AND m.user_id = ? AND g.garden_status = 'ACTIVE'
                """)
                .params(id, userId).query(Role.class).optional().orElseThrow(this::missingGarden);
    }

    private void requireOwner(long id, long userId) {
        if (requireMember(id, userId) != Role.OWNER) throw forbidden();
    }

    private Summary summary(long id, long userId) {
        return jdbc.sql(SUMMARY + " WHERE g.id = ? AND g.visibility <> 'PERSONAL'")
                .params(userId, id).query(Summary.class).optional().orElseThrow(this::missingGarden);
    }

    private void addMember(long id, long userId, Role role) {
        jdbc.sql("INSERT INTO garden_members (garden_id, user_id, role) VALUES (?, ?, ?)")
                .params(id, userId, role.name()).update();
    }

    private ResourceNotFoundException missingGarden() {
        return new ResourceNotFoundException("Shared garden not found.");
    }

    private ResourceNotFoundException invalidInvitation() {
        return new ResourceNotFoundException("This invitation is unavailable or expired.");
    }

    private GardenPermissionException forbidden() {
        return new GardenPermissionException("Only the garden owner can manage members and invitations.");
    }

    public enum Role { OWNER, ADMIN, MEMBER }
    public enum Visibility { PUBLIC, PRIVATE }

    public record Summary(long id, String name, String description, Visibility visibility, Role role) {}
    public record Member(long userId, String displayName, Role role, OffsetDateTime joinedAt) {}
    public record Invitation(UUID code, OffsetDateTime expiresAt, OffsetDateTime revokedAt, OffsetDateTime redeemedAt) {}
}
