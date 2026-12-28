package com.bloomtime.controller;

import com.bloomtime.service.ProfileService;
import com.fasterxml.jackson.annotation.JsonAnySetter;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/profile")
public class ProfileController {
    private final ProfileService profiles;

    public ProfileController(ProfileService profiles) {
        this.profiles = profiles;
    }

    @GetMapping
    public ProfileService.Profile read(@AuthenticationPrincipal Long id) {
        return profiles.read(id);
    }

    @PutMapping
    public ProfileService.Profile update(@AuthenticationPrincipal Long id, @Valid @RequestBody Update request) {
        return profiles.update(id, request);
    }

    public record Update(@NotBlank @Size(min = 2, max = 80) String displayName,
                         @NotNull @Pattern(regexp = "[a-z0-9_]{3,32}") String username,
                         @NotNull @Size(max = 280) String biography,
                         @NotNull @Pattern(regexp = "rabbit|cat|bear|bird|daisy|mushroom|fox|deer|hedgehog|owl|squirrel|frog") String avatar) {
        @JsonAnySetter
        public void rejectUnknown(String key, Object value) {
            throw new IllegalArgumentException("Unsupported profile field");
        }
    }
}
