package com.bloomtime.service;

import com.bloomtime.exception.ConflictException;
import com.bloomtime.exception.ResourceNotFoundException;
import com.bloomtime.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class EconomyService {
    private static final String CATALOG_COLUMNS = """
            id, name, description, category, coin_price, unlock_xp,
            asset_id, footprint, width, height, anchor_x, anchor_y
            """;

    private final JdbcClient jdbc;
    private final UserRepository users;
    private final int xpPerMinute;
    private final int coinsPerMinute;

    public EconomyService(JdbcClient jdbc, UserRepository users,
                          @Value("${app.economy.xp-per-minute:1}") int xpPerMinute,
                          @Value("${app.economy.coins-per-minute:1}") int coinsPerMinute) {
        if (xpPerMinute < 0 || coinsPerMinute < 0) {
            throw new IllegalArgumentException("Focus reward rates must be nonnegative.");
        }
        this.jdbc = jdbc;
        this.users = users;
        this.xpPerMinute = xpPerMinute;
        this.coinsPerMinute = coinsPerMinute;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public EconomySnapshot snapshot(long userId) {
        var catalog = jdbc.sql("SELECT " + CATALOG_COLUMNS + " FROM marketplace_items ORDER BY coin_price, id")
                .query(MarketplaceItem.class).list();
        var inventory = jdbc.sql("""
                SELECT item_id, quantity FROM inventory_items WHERE user_id = ? AND quantity > 0 ORDER BY item_id
                """).param(userId).query(InventoryEntry.class).list();
        return new EconomySnapshot(wallet(userId), catalog, inventory);
    }

    // The completion transaction already holds the same user-row lock as purchases.
    @Transactional(propagation = Propagation.MANDATORY)
    public void awardFocusCompletion(long userId, long sessionId, int minutes) {
        long xp = (long) minutes * xpPerMinute;
        long coins = (long) minutes * coinsPerMinute;
        jdbc.sql("""
                INSERT INTO wallet_transactions (user_id, focus_session_id, xp_delta, coin_delta)
                VALUES (?, ?, ?, ?)
                """).params(userId, sessionId, xp, coins).update();

        int updated = jdbc.sql("UPDATE wallets SET xp = xp + ?, coins = coins + ? WHERE user_id = ?")
                .params(xp, coins, userId).update();
        if (updated == 0) {
            jdbc.sql("INSERT INTO wallets (user_id, xp, coins) VALUES (?, ?, ?)")
                    .params(userId, xp, coins).update();
        }
    }

    @Transactional
    public PurchaseReceipt purchase(long userId, String itemId, UUID purchaseKey) {
        users.findByIdForUpdate(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found."));

        var previous = jdbc.sql("""
                SELECT purchase_key, item_id, -coin_delta AS coins_spent
                FROM wallet_transactions WHERE user_id = ? AND purchase_key = ?
                """).params(userId, purchaseKey).query(PurchaseReceipt.class).optional();
        if (previous.isPresent()) {
            var receipt = previous.get();
            if (!receipt.itemId().equals(itemId)) {
                throw new ConflictException("This purchase key was already used for another item.");
            }
            return receipt;
        }

        var item = jdbc.sql("SELECT " + CATALOG_COLUMNS + " FROM marketplace_items WHERE id = ?")
                .param(itemId).query(MarketplaceItem.class).optional()
                .orElseThrow(() -> new ResourceNotFoundException("Marketplace item not found."));
        if (wallet(userId).xp() < item.unlockXp()) {
            throw new ConflictException("Reach " + item.unlockXp() + " XP to unlock this item.");
        }
        int debited = jdbc.sql("UPDATE wallets SET coins = coins - ? WHERE user_id = ? AND coins >= ?")
                .params(item.coinPrice(), userId, item.coinPrice()).update();
        if (debited == 0) {
            throw new ConflictException("You do not have enough Bloom Coins.");
        }

        jdbc.sql("""
                INSERT INTO wallet_transactions (user_id, item_id, purchase_key, xp_delta, coin_delta)
                VALUES (?, ?, ?, 0, ?)
                """).params(userId, itemId, purchaseKey, -item.coinPrice()).update();
        addInventoryItem(userId, itemId);
        return new PurchaseReceipt(purchaseKey, itemId, item.coinPrice());
    }

    // Both callers hold the account lock through the end of their transaction.
    @Transactional(propagation = Propagation.MANDATORY)
    public void addInventoryItem(long userId, String itemId) {
        int updated = jdbc.sql("""
                UPDATE inventory_items SET quantity = quantity + 1 WHERE user_id = ? AND item_id = ?
                """).params(userId, itemId).update();
        if (updated == 0) {
            jdbc.sql("INSERT INTO inventory_items (user_id, item_id, quantity) VALUES (?, ?, 1)")
                    .params(userId, itemId).update();
        }
    }

    private Wallet wallet(long userId) {
        return jdbc.sql("SELECT xp, coins FROM wallets WHERE user_id = ?")
                .param(userId).query(Wallet.class).optional().orElse(new Wallet(0, 0));
    }

    public record Wallet(long xp, long coins) {}

    public record MarketplaceItem(String id, String name, String description, String category,
                                  int coinPrice, int unlockXp, String assetId, int footprint,
                                  int width, int height, double anchorX, double anchorY) {}

    public record InventoryEntry(String itemId, int quantity) {}

    public record EconomySnapshot(Wallet wallet, List<MarketplaceItem> catalog, List<InventoryEntry> inventory) {}

    public record PurchaseReceipt(UUID purchaseKey, String itemId, long coinsSpent) {}
}
