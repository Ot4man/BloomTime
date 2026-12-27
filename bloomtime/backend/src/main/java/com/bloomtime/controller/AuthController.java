package com.bloomtime.controller;

import com.bloomtime.dto.AuthResponse;
import com.bloomtime.dto.LoginRequest;
import com.bloomtime.dto.RegisterRequest;
import com.bloomtime.dto.UserResponse;
import com.bloomtime.service.AuthService;
import com.bloomtime.security.JwtService;
import com.bloomtime.exception.UnauthorizedException;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.CookieValue;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final String COOKIE_NAME = "bloomtime_session";
    private static final String COOKIE_PATH = "/api/auth/browser-session";
    private final AuthService authService;
    private final JwtService jwtService;
    private final boolean secureCookie;

    public AuthController(AuthService authService, JwtService jwtService,
                          @Value("${app.auth.secure-cookie:false}") boolean secureCookie) {
        this.authService = authService;
        this.jwtService = jwtService;
        this.secureCookie = secureCookie;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request,
                                                 HttpServletRequest httpRequest) {
        return signIn(authService.register(request), HttpStatus.CREATED, httpRequest);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request,
                                              HttpServletRequest httpRequest) {
        return signIn(authService.login(request), HttpStatus.OK, httpRequest);
    }

    @PostMapping(path = "/browser-session", headers = "X-BloomTime-Session=1")
    public ResponseEntity<AuthResponse> restore(@CookieValue(name = COOKIE_NAME, required = false) String token) {
        if (token == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).cacheControl(CacheControl.noStore()).build();
        }
        JwtService.Identity identity;
        try {
            identity = jwtService.parseIdentity(token);
        } catch (JwtException | IllegalArgumentException ex) {
            throw new UnauthorizedException("Your session expired. Please sign in again.");
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new AuthResponse(token, authService.restore(identity)));
    }

    @DeleteMapping(path = "/browser-session", headers = "X-BloomTime-Session=1")
    public ResponseEntity<Void> logout(HttpServletRequest request) {
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.SET_COOKIE, browserCookie("", request).maxAge(0).build().toString())
                .build();
    }

    private ResponseEntity<AuthResponse> signIn(AuthResponse auth, HttpStatus status, HttpServletRequest request) {
        return ResponseEntity.status(status).cacheControl(CacheControl.noStore())
                .header(HttpHeaders.SET_COOKIE, browserCookie(auth.token(), request).build().toString())
                .body(auth);
    }

    private ResponseCookie.ResponseCookieBuilder browserCookie(String value, HttpServletRequest request) {
        return ResponseCookie.from(COOKIE_NAME, value)
                .httpOnly(true)
                .secure(secureCookie || request.isSecure())
                .sameSite("Strict")
                .path(COOKIE_PATH);
    }

    @GetMapping("/me")
    public UserResponse me(@AuthenticationPrincipal Long userId) {
        return authService.getProfile(userId);
    }
}
