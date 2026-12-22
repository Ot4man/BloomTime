package com.bloomtime.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "flowers")
public class Flower {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 60)
    private String name;

    @Column(nullable = false, length = 300)
    private String description;

    @Column(name = "image_url", nullable = false, length = 255)
    private String imageUrl;

    @Column(name = "slug", nullable = false, unique = true, length = 40)
    private String slug;

    @Column(name = "accent_color", nullable = false, length = 20)
    private String accentColor;

    @Column(name = "unlock_sessions", nullable = false)
    private int unlockSessions;

    protected Flower() {
    }

    public Flower(String slug, String name, String description, String imageUrl, String accentColor, int unlockSessions) {
        this.slug = slug;
        this.name = name;
        this.description = description;
        this.imageUrl = imageUrl;
        this.accentColor = accentColor;
        this.unlockSessions = unlockSessions;
    }

    public Long getId() {
        return id;
    }

    public String getSlug() {
        return slug;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getImageUrl() {
        return imageUrl;
    }

    public void setImageUrl(String imageUrl) {
        this.imageUrl = imageUrl;
    }

    public String getAccentColor() {
        return accentColor;
    }

    public int getUnlockSessions() {
        return unlockSessions;
    }
}
