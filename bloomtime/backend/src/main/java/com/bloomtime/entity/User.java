package com.bloomtime.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import java.util.UUID;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "users")
public class User {
    public enum Role { USER, ADMIN }
    public enum Status { ACTIVE, BLOCKED, REMOVED }

    @Column(nullable = false, unique = true, length = 32)
    private String username = "bloom_" + UUID.randomUUID().toString().substring(0, 12).replace("-", "");
    @Column(nullable = false, length = 280)
    private String biography = "";
    @Column(nullable = false, length = 20)
    private String avatar = "rabbit";
    @Enumerated(EnumType.STRING)
    @Column(name = "account_role", nullable = false, length = 10)
    private Role role = Role.USER;
    @Enumerated(EnumType.STRING)
    @Column(name = "account_status", nullable = false, length = 10)
    private Status status = Status.ACTIVE;
    @Column(name = "token_version", nullable = false)
    private int tokenVersion;

    public String getUsername() { return username; }
    public String getBiography() { return biography; }
    public String getAvatar() { return avatar; }
    public Role getRole() { return role; }
    public Status getStatus() { return status; }
    public int getTokenVersion() { return tokenVersion; }
    public boolean isActive() { return status == Status.ACTIVE; }

    public void updateProfile(String displayName, String username, String biography, String avatar) {
        this.displayName = displayName;
        this.username = username;
        this.biography = biography;
        this.avatar = avatar;
    }

    public void changeStatus(Status status) {
        this.status = status;
        tokenVersion++;
    }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "display_name", nullable = false, length = 80)
    private String displayName;

    @Column(nullable = false, unique = true, length = 160)
    private String email;

    @Column(name = "password_hash", nullable = false, length = 120)
    private String passwordHash;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected User() {
    }

    public User(String displayName, String email, String passwordHash) {
        this.displayName = displayName;
        this.email = email;
        this.passwordHash = passwordHash;
    }

    @PrePersist
    void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = Instant.now();
        }
    }

    public Long getId() {
        return id;
    }

    public String getDisplayName() {
        return displayName;
    }

    public String getEmail() {
        return email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
