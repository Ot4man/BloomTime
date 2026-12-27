package com.bloomtime.service;

import com.bloomtime.dto.AuthResponse;
import com.bloomtime.dto.LoginRequest;
import com.bloomtime.dto.RegisterRequest;
import com.bloomtime.dto.UserResponse;
import com.bloomtime.entity.User;
import com.bloomtime.exception.ConflictException;
import com.bloomtime.exception.ResourceNotFoundException;
import com.bloomtime.exception.UnauthorizedException;
import com.bloomtime.repository.UserRepository;
import com.bloomtime.security.JwtService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
@Transactional(readOnly = true)
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final PersonalGardenService gardens;

    public AuthService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService,
                       PersonalGardenService gardens) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.gardens = gardens;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ConflictException("An account with this email already exists.");
        }

        String displayName = request.displayName().trim();
        String passwordHash = passwordEncoder.encode(request.password());
        User saved = userRepository.save(new User(displayName, normalizedEmail, passwordHash));
        gardens.provision(saved.getId());
        String token = jwtService.generateToken(saved.getId(), saved.getEmail(), saved.getTokenVersion());
        return new AuthResponse(token, UserResponse.from(saved));
    }

    public AuthResponse login(LoginRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        User user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new UnauthorizedException("Invalid email or password."));

        if (!user.isActive() || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new UnauthorizedException("Invalid email or password.");
        }

        String token = jwtService.generateToken(user.getId(), user.getEmail(), user.getTokenVersion());
        return new AuthResponse(token, UserResponse.from(user));
    }

    public UserResponse getProfile(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found."));
        return UserResponse.from(user);
    }

    public UserResponse restore(JwtService.Identity identity) {
        return userRepository.findById(identity.id())
                .filter(user -> user.isActive() && user.getTokenVersion() == identity.version())
                .map(UserResponse::from)
                .orElseThrow(() -> new UnauthorizedException("Please sign in again."));
    }
}
