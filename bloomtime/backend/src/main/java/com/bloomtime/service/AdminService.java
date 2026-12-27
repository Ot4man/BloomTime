package com.bloomtime.service;

import com.bloomtime.entity.User;
import com.bloomtime.exception.ConflictException;
import com.bloomtime.exception.GardenPermissionException;
import com.bloomtime.exception.ResourceNotFoundException;
import com.bloomtime.repository.UserRepository;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class AdminService {
    private static final int PAGE_SIZE = 10;
    private final JdbcClient jdbc;
    private final UserRepository users;

    public AdminService(JdbcClient jdbc, UserRepository users) {
        this.jdbc = jdbc;
        this.users = users;
    }

    private void requireAdmin(long actor) {
        if (users.findById(actor).filter(u -> u.isActive() && u.getRole() == User.Role.ADMIN).isEmpty()) {
            throw new GardenPermissionException("Administrator access required.");
        }
    }

    public Overview overview(long actor) {
        requireAdmin(actor);
        return jdbc.sql("""
                SELECT count(*) AS users,
                    count(*) FILTER (WHERE account_status='ACTIVE') AS active,
                    count(*) FILTER (WHERE account_status='BLOCKED') AS blocked,
                    (SELECT count(*) FROM gardens) AS gardens,
                    (SELECT count(*) FROM gardens WHERE visibility='PERSONAL') AS personal,
                    (SELECT count(*) FROM gardens WHERE visibility<>'PERSONAL') AS shared
                FROM users
                """).query(Overview.class).single();
    }

    public Page<Account> accounts(long actor, String search, int page) {
        requireAdmin(actor);
        return list("""
                SELECT id, username, display_name, email, created_at, avatar, biography,
                    account_role AS role, account_status AS status
                FROM users
                WHERE lower(username) LIKE :term ESCAPE '!' OR lower(display_name) LIKE :term ESCAPE '!'
                   OR lower(email) LIKE :term ESCAPE '!'
                """, search, page, Account.class);
    }

    public Page<Garden> gardens(long actor, String search, int page) {
        requireAdmin(actor);
        return list("""
                SELECT g.id, coalesce(g.name, u.display_name) AS name, u.display_name AS owner,
                    g.visibility, g.created_at, g.garden_status AS status, g.description,
                    (SELECT count(*) FROM placed_objects o WHERE o.garden_id=g.id) AS planted
                FROM gardens g LEFT JOIN users u ON u.id=g.owner_id
                WHERE lower(g.name) LIKE :term ESCAPE '!' OR lower(u.display_name) LIKE :term ESCAPE '!'
                   OR lower(g.visibility) LIKE :term ESCAPE '!'
                """, search, page, Garden.class);
    }

    private <T> Page<T> list(String query, String search, int page, Class<T> type) {
        String term = "%" + search.strip().toLowerCase(Locale.ROOT)
                .replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
        var results = jdbc.sql(query + " ORDER BY id DESC LIMIT :limit OFFSET :offset")
                .param("term", term).param("limit", PAGE_SIZE + 1).param("offset", page * PAGE_SIZE)
                .query(type).list();
        boolean more = results.size() > PAGE_SIZE;
        return new Page<>(more ? results.subList(0, PAGE_SIZE) : results, more);
    }

    @Transactional
    public void changeAccount(long actor, long id, User.Status status) {
        requireAdmin(actor);
        User target = users.findByIdForUpdate(id).orElseThrow(() -> new ResourceNotFoundException("Account not found."));
        if (target.getRole() == User.Role.ADMIN) throw new GardenPermissionException("Administrator accounts are protected.");
        if (target.getStatus() == User.Status.REMOVED || target.getStatus() == status) {
            throw new ConflictException("Account status cannot be changed.");
        }
        target.changeStatus(status);
    }

    @Transactional
    public void changeGarden(long actor, long id, GardenStatus status) {
        requireAdmin(actor);
        int changed = jdbc.sql("""
                UPDATE gardens SET garden_status = :status, revision = revision + 1
                WHERE id = :id AND owner_id IS NOT NULL AND garden_status <> 'REMOVED'
                  AND garden_status <> :status
                """).param("status", status.name()).param("id", id).update();
        if (changed == 0) throw new ConflictException("Garden is protected, missing or already in this state.");
    }

    public enum GardenStatus { ACTIVE, ARCHIVED, REMOVED }
    public record Overview(long users, long active, long blocked, long gardens, long personal, long shared) {}
    public record Page<T>(List<T> items, boolean more) {}
    public record Account(long id, String username, String displayName, String email, OffsetDateTime createdAt,
                          String avatar, String biography, User.Role role, User.Status status) {}
    public record Garden(long id, String name, String owner, String visibility, OffsetDateTime createdAt,
                         GardenStatus status, String description, long planted) {}
}
