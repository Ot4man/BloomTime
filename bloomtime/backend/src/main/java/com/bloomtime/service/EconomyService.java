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
import java.time.OffsetDateTime;
import java.util.UUID;

@Service
public class EconomyService {
    private static final ExchangeRate RATE = new ExchangeRate(100, 10);
    private static final String EXCHANGES = """
            SELECT id, exchange_key, xp_spent, coins_earned, created_at
            FROM xp_exchanges WHERE user_id = ?
            """;
    private static final String CATALOG_QUERY = """
            SELECT id, name, description, category, coin_price, unlock_xp,
            asset_id, footprint, width, height, anchor_x, anchor_y, s.roaming_radius
            FROM marketplace_items m LEFT JOIN animal_species s ON s.item_id = m.id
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
        var catalog = jdbc.sql(CATALOG_QUERY + " ORDER BY coin_price, id")
                .query(MarketplaceItem.class).list();
        var inventory = jdbc.sql("""
                SELECT item_id, quantity FROM inventory_items WHERE user_id = ? AND quantity > 0 ORDER BY item_id
                """).param(userId).query(InventoryEntry.class).list();
        return new EconomySnapshot(wallet(userId), catalog, inventory, RATE, availableAnimals(userId));
    }

    @Transactional(readOnly = true)
    public List<Exchange> history(long userId, Long before) {
        return jdbc.sql(EXCHANGES + " AND id < ? ORDER BY id DESC LIMIT 20")
                .params(userId, before == null ? Long.MAX_VALUE : before).query(Exchange.class).list();
    }

    @Transactional
    public ExchangeReceipt exchange(long userId, long amount, UUID key) {
        if (amount < RATE.xp() || amount % RATE.xp() != 0) {
            throw new IllegalArgumentException("Exchange a positive multiple of " + RATE.xp() + " XP.");
        }
        users.findByIdForUpdate(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User account not found."));
        var previous = jdbc.sql(EXCHANGES + " AND exchange_key = ?")
                .params(userId, key).query(Exchange.class).optional();
        if (previous.isPresent()) {
            if (previous.get().xpSpent() != amount) {
                throw new ConflictException("This exchange key was already used for a different amount.");
            }
            return new ExchangeReceipt(wallet(userId), previous.get());
        }
        long coins = amount / RATE.xp() * RATE.coins();
        int changed = jdbc.sql("""
                UPDATE wallets SET xp_spent = xp_spent + ?, coins = coins + ?
                WHERE user_id = ? AND xp - xp_spent >= ?
                """).params(amount, coins, userId, amount).update();
        if (changed != 1) throw new ConflictException("You do not have enough available XP.");
        jdbc.sql("""
                INSERT INTO xp_exchanges (user_id, exchange_key, xp_spent, coins_earned)
                VALUES (?, ?, ?, ?)
                """).params(userId, key, amount, coins).update();
        var entry = jdbc.sql(EXCHANGES + " AND exchange_key = ?")
                .params(userId, key).query(Exchange.class).single();
        return new ExchangeReceipt(wallet(userId), entry);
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
                """).params(userId, purchaseKey).query(Purchase.class).optional();
        if (previous.isPresent()) {
            var receipt = previous.get();
            if (!receipt.itemId().equals(itemId)) {
                throw new ConflictException("This purchase key was already used for another item.");
            }
            return receipt(userId, receipt);
        }

        var item = jdbc.sql(CATALOG_QUERY + " WHERE id = ?")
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
        if ("ANIMAL".equals(item.category())) {
            int created = jdbc.sql("""
                    INSERT INTO animal_instances (purchase_id)
                    SELECT id FROM wallet_transactions WHERE user_id = ? AND purchase_key = ?
                    """).params(userId, purchaseKey).update();
            if (created != 1) throw new IllegalStateException("Animal purchase identity could not be recorded.");
        }
        return receipt(userId, new Purchase(purchaseKey, itemId, item.coinPrice()));
    }

    private PurchaseReceipt receipt(long userId, Purchase purchase) {
        int quantity = jdbc.sql("SELECT quantity FROM inventory_items WHERE user_id = ? AND item_id = ?")
                .params(userId, purchase.itemId()).query(Integer.class).optional().orElse(0);
        var animal = jdbc.sql(ANIMALS + " WHERE t.user_id = ? AND t.purchase_key = ? AND a.garden_id IS NULL")
                .params(userId, purchase.purchaseKey()).query(Animal.class).optional().orElse(null);
        return new PurchaseReceipt(purchase.purchaseKey(), purchase.itemId(), purchase.coinsSpent(),
                wallet(userId), quantity, animal);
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
        return jdbc.sql("SELECT xp, coins, xp - xp_spent AS available_xp FROM wallets WHERE user_id = ?")
                .param(userId).query(Wallet.class).optional().orElse(new Wallet(0, 0, 0));
    }

    public record Wallet(long xp, long coins, long availableXp) {}
    public record ExchangeRate(int xp, int coins) {}
    public record Exchange(long id, UUID exchangeKey, long xpSpent, long coinsEarned, OffsetDateTime createdAt) {}
    public record ExchangeReceipt(Wallet wallet, Exchange exchange) {}

    public record MarketplaceItem(String id, String name, String description, String category,
                                  int coinPrice, int unlockXp, String assetId, int footprint,
                                  int width, int height, double anchorX, double anchorY, Integer roamingRadius) {}

    public record InventoryEntry(String itemId, int quantity) {}

    public record EconomySnapshot(Wallet wallet, List<MarketplaceItem> catalog, List<InventoryEntry> inventory,
                                  ExchangeRate exchangeRate, List<Animal> animals) {}

    public record Animal(long id, long ownerId, String ownerName, String itemId, String name, String customName,
                         Long gardenId, Integer gridRow, Integer gridCol, int roamingRadius,
                         double anchorX, double anchorY) {}

    private static final String ANIMALS = """
            SELECT a.purchase_id AS id, t.user_id AS owner_id, u.display_name AS owner_name, t.item_id,
                   i.name, a.custom_name, a.garden_id, a.grid_row, a.grid_col, s.roaming_radius,
                   i.anchor_x, i.anchor_y
            FROM animal_instances a JOIN wallet_transactions t ON t.id = a.purchase_id
            JOIN users u ON u.id = t.user_id JOIN marketplace_items i ON i.id = t.item_id
            JOIN animal_species s ON s.item_id = t.item_id
            """;

    private List<Animal> availableAnimals(long userId) {
        return jdbc.sql(ANIMALS + " WHERE t.user_id = ? AND a.garden_id IS NULL ORDER BY a.purchase_id")
                .param(userId).query(Animal.class).list();
    }

    List<Animal> gardenAnimals(long gardenId) {
        return jdbc.sql(ANIMALS + " WHERE a.garden_id = ? ORDER BY a.purchase_id")
                .param(gardenId).query(Animal.class).list();
    }

    Animal ownedAnimal(long userId, long id) {
        return jdbc.sql(ANIMALS + " WHERE t.user_id = ? AND a.purchase_id = ?")
                .params(userId, id).query(Animal.class).optional()
                .orElseThrow(() -> new ResourceNotFoundException("Animal not found."));
    }

    private record Purchase(UUID purchaseKey, String itemId, long coinsSpent) {}
    public record PurchaseReceipt(UUID purchaseKey, String itemId, long coinsSpent, Wallet wallet, int quantity,
                                  Animal animal) {}
}
