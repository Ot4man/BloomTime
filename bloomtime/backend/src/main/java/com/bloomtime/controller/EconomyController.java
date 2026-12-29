package com.bloomtime.controller;

import com.bloomtime.service.EconomyService;
import com.bloomtime.service.EconomyService.EconomySnapshot;
import com.bloomtime.service.EconomyService.PurchaseReceipt;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/economy")
public class EconomyController {
    private final EconomyService economy;

    public EconomyController(EconomyService economy) {
        this.economy = economy;
    }

    @GetMapping
    public EconomySnapshot snapshot(@AuthenticationPrincipal Long userId) {
        return economy.snapshot(userId);
    }

    @PostMapping("/purchases")
    public PurchaseReceipt purchase(@AuthenticationPrincipal Long userId, @Valid @RequestBody PurchaseRequest request) {
        return economy.purchase(userId, request.itemId(), request.purchaseKey());
    }

    public record PurchaseRequest(@NotBlank @Size(max = 40) String itemId, @NotNull UUID purchaseKey) {}

    @GetMapping("/exchanges")
    public List<EconomyService.Exchange> history(@AuthenticationPrincipal Long userId,
                                                 @RequestParam(required = false) Long before) {
        if (before != null && before <= 0) throw new IllegalArgumentException("Invalid history cursor.");
        return economy.history(userId, before);
    }

    @PostMapping("/exchanges")
    public EconomyService.ExchangeReceipt exchange(@AuthenticationPrincipal Long userId,
                                                   @Valid @RequestBody ExchangeRequest request) {
        long amount;
        try {
            amount = request.xp().longValueExact();
        } catch (ArithmeticException ex) {
            throw new IllegalArgumentException("Use a whole number of XP.");
        }
        return economy.exchange(userId, amount, request.exchangeKey());
    }

    public record ExchangeRequest(@NotNull BigDecimal xp, @NotNull UUID exchangeKey) {}
}
