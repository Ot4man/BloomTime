package com.bloomtime.service;

import com.bloomtime.controller.ProfileController.Update;
import com.bloomtime.entity.User;
import com.bloomtime.exception.ConflictException;
import com.bloomtime.exception.UnauthorizedException;
import com.bloomtime.repository.UserRepository;
import java.time.Instant;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class ProfileService {
    private final UserRepository users;
    private final JdbcClient jdbc;

    public ProfileService(UserRepository users, JdbcClient jdbc) {
        this.users = users;
        this.jdbc = jdbc;
    }

    public Profile read(long id) {
        return profile(users.findById(id).filter(User::isActive).orElseThrow(this::unauthorized));
    }

    @Transactional
    public Profile update(long id, Update request) {
        User user = users.findByIdForUpdate(id).filter(User::isActive).orElseThrow(this::unauthorized);
        String name = request.displayName().strip();
        if (name.length() < 2) throw new IllegalArgumentException("Display name is too short.");
        if (users.existsByUsernameAndIdNot(request.username(), id)) {
            throw new ConflictException("That username is already in use.");
        }
        user.updateProfile(name, request.username(), request.biography().strip(), request.avatar());
        try {
            users.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            throw new ConflictException("That username is already in use.");
        }
        return profile(user);
    }

    private UnauthorizedException unauthorized() {
        return new UnauthorizedException("Please sign in again.");
    }

    private Profile profile(User user) {
        long planted = jdbc.sql("SELECT count(*) FROM placed_objects WHERE contributor_id = ?")
                .param(user.getId()).query(Long.class).single();
        long minutes = jdbc.sql("""
                SELECT coalesce(sum(duration_minutes), 0) FROM focus_sessions
                WHERE user_id = ? AND status = 'COMPLETED'
                """).param(user.getId()).query(Long.class).single();
        return new Profile(user.getId(), user.getUsername(), user.getDisplayName(), user.getBiography(),
                user.getAvatar(), user.getCreatedAt(), planted, minutes);
    }

    public record Profile(long id, String username, String displayName, String biography, String avatar,
                          Instant createdAt, long planted, long focusMinutes) {}
}
