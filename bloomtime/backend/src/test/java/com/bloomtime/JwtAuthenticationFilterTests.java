package com.bloomtime;

import com.bloomtime.exception.ApiErrorWriter;
import com.bloomtime.repository.UserRepository;
import com.bloomtime.security.JwtAuthenticationFilter;
import com.bloomtime.security.JwtService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class JwtAuthenticationFilterTests {
    @Test
    void returnsSafeStructuredErrorWhenUserLookupCannotReachDatabase() throws Exception {
        JwtService tokens = mock(JwtService.class);
        UserRepository users = mock(UserRepository.class);
        when(tokens.parseIdentity("test-token")).thenReturn(new JwtService.Identity(1, 0));
        when(users.findById(1L)).thenThrow(new DataAccessResourceFailureException("jdbc password=secret"));
        var filter = new JwtAuthenticationFilter(tokens, users,
                new ApiErrorWriter(new ObjectMapper().findAndRegisterModules()));
        var request = new MockHttpServletRequest("GET", "/api/profile");
        request.addHeader("Authorization", "Bearer test-token");
        var response = new MockHttpServletResponse();

        filter.doFilter(request, response, new MockFilterChain());

        assertThat(response.getStatus()).isEqualTo(503);
        assertThat(response.getContentAsString()).contains("\"code\":\"SERVICE_UNAVAILABLE\"")
                .contains("\"path\":\"/api/profile\"")
                .doesNotContain("jdbc", "password", "secret");
    }
}
