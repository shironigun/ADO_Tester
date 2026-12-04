using QaAutomation.Core.Configuration;

namespace QaAutomation.Core.Models;

/// <summary>
/// Known automation-unit slugs + aliases (Plan suite mapping) and New Scan selectable entries.
/// Nested product surfaces (e.g. Gift cards under Orders) are first-class units — not collapsed
/// into their side-menu parent.
/// <para>
/// The unit map is product-specific, so it is CONFIG-DRIVEN: the committed defaults below describe a
/// fictional online store, and a real product's map is loaded at startup from the
/// <see cref="ProductCatalogOptions"/> section (git-ignored <c>config/product-catalog.local.json</c>,
/// see <c>config/product-catalog.example.json</c>) via <see cref="Configure"/>.
/// </para>
/// </summary>
public static class AutomationUnitCatalog
{
    /// <summary>Fictional defaults: slug → display/alias tokens (case-insensitive contains / equals).</summary>
    public static IReadOnlyList<(string Slug, string[] Aliases)> DefaultUnits { get; } =
    [
        ("gift-cards", ["gift cards", "gift-cards", "gift card"]),
        ("returns-review", ["returns review", "returns-review"]),
        ("product-reviews", ["product reviews", "product-reviews", "reviews"]),
        ("orders", ["orders", "order"]),
        ("customers", ["customers", "customer"]),
        ("messaging", ["messaging", "messages", "inbox"]),
        ("inventory", ["inventory"]),
        ("cart", ["cart", "basket"]),
        ("payment", ["payment", "payments"]),
        ("shipping", ["shipping", "shipments"]),
        ("tasks", ["tasks", "task"]),
        ("timeline", ["timeline"]),
        ("broadcast", ["broadcast"]),
        ("automation", ["automation"]),
        ("dashboard", ["dashboard"]),
        ("settings", ["settings"]),
        ("promotions", ["promotions", "promotion", "coupons"]),
        ("catalog", ["catalog", "products"]),
        ("user-profile", ["user profile", "user-profile", "profile"]),
        ("authentication", ["authentication", "auth", "login"]),
    ];

    /// <summary>
    /// Fictional defaults for the units shown in New Scan. Nested surfaces carry parent context for the
    /// dropdown label. Paths are FRS atlas defaults (repo-relative).
    /// </summary>
    public static IReadOnlyList<AutomationUnitChoice> DefaultSelectable { get; } =
    [
        new("orders", "Orders", null, "/orders",
            "src/components/orders",
            ["src/components/orders", "src/services/orders"]),
        new("gift-cards", "Gift cards", "Orders", "/gift-cards",
            "src/components/gift-cards",
            [
                "src/components/gift-cards",
                "gift-cards",
            ]),
        new("customers", "Customers", null, "/customers",
            "src/components/customer",
            ["src/components/customer"]),
        new("catalog", "Catalog", null, "/catalog",
            "src/components/catalog",
            ["src/components/catalog"]),
        new("messaging", "Messaging", null, "/messaging",
            "src/components/messaging",
            ["src/components/messaging", "messaging"]),
        new("inventory", "Inventory", null, "/inventory",
            "src/components/inventory",
            ["src/components/inventory"]),
        new("cart", "Cart", null, "/cart",
            "src/components/cart",
            ["src/components/cart"]),
        new("payment", "Payment", null, "/payment",
            "src/components/payment",
            ["src/components/payment"]),
        new("shipping", "Shipping", null, "/shipping",
            "src/components/shipping",
            ["src/components/shipping"]),
        new("dashboard", "Dashboard", null, "/dashboard",
            "src/components/dashboard",
            ["src/components/dashboard"]),
        new("tasks", "Tasks", null, "/tasks",
            "src/components/orders",
            ["src/components/orders", "src/services/orders"]),
        new("settings", "Settings", null, "/settings",
            "src/components/setting",
            ["src/components/setting"]),
        new("broadcast", "Broadcast", null, "/broadcast",
            "src/components/broadcast",
            ["src/components/broadcast"]),
        new("timeline", "Timeline", null, "/timeline",
            "src/components/timeline",
            ["src/components/timeline"]),
        new("promotions", "Promotions", null, "/promotions",
            "src/components/promotions",
            ["src/components/promotions"]),
        new("authentication", "Authentication", null, "/login",
            "src/components/authentication",
            ["src/components/authentication"]),
        new("user-profile", "User profile", null, "/user-profile",
            "src/components/user-profile",
            ["src/components/user-profile"]),
        new("automation", "Automation", null, "/automation",
            "src/components/automation",
            ["src/components/automation"]),
    ];

    private static IReadOnlyList<(string Slug, string[] Aliases)> _units = DefaultUnits;
    private static IReadOnlyList<AutomationUnitChoice> _selectable = DefaultSelectable;

    /// <summary>Active slug → alias map (configured, else the fictional defaults).</summary>
    public static IReadOnlyList<(string Slug, string[] Aliases)> Units => _units;

    public static IReadOnlyList<string> Slugs => Units.Select(u => u.Slug).ToList();

    /// <summary>Active New Scan entries (configured, else the fictional defaults).</summary>
    public static IReadOnlyList<AutomationUnitChoice> Selectable => _selectable;

    /// <summary>
    /// Replace the active catalog from configuration. Each list is replaced independently and only when
    /// the configured list is non-empty, so a partial config keeps the defaults for the other list.
    /// Called once at startup.
    /// </summary>
    public static void Configure(ProductCatalogOptions? options)
    {
        if (options is null) return;
        var units = UnitsFrom(options);
        if (units.Count > 0) _units = units;
        var selectable = SelectableFrom(options);
        if (selectable.Count > 0) _selectable = selectable;
    }

    /// <summary>Configured alias map (blank slugs/aliases dropped); empty when none configured.</summary>
    public static IReadOnlyList<(string Slug, string[] Aliases)> UnitsFrom(ProductCatalogOptions options) =>
        options.Units
            .Where(u => !string.IsNullOrWhiteSpace(u.Slug))
            .Select(u => (u.Slug.Trim(), u.Aliases.Where(a => !string.IsNullOrWhiteSpace(a)).ToArray()))
            .ToList();

    /// <summary>Configured New Scan entries (blank slugs dropped); empty when none configured.</summary>
    public static IReadOnlyList<AutomationUnitChoice> SelectableFrom(ProductCatalogOptions options) =>
        options.Selectable
            .Where(s => !string.IsNullOrWhiteSpace(s.Slug))
            .Select(s => new AutomationUnitChoice(
                s.Slug.Trim(),
                string.IsNullOrWhiteSpace(s.DisplayName) ? s.Slug.Trim() : s.DisplayName,
                string.IsNullOrWhiteSpace(s.ParentShell) ? null : s.ParentShell,
                s.RoutePath ?? "",
                s.FrontendPath ?? "",
                s.SourceDirs.ToList()))
            .ToList();

    /// <summary>Restore the fictional defaults (tests).</summary>
    public static void ResetToDefaults()
    {
        _units = DefaultUnits;
        _selectable = DefaultSelectable;
    }
}

/// <param name="Slug">Disk / session / FRS / impact unit key (e.g. <c>gift-cards</c>).</param>
/// <param name="DisplayName">Short label for the picker.</param>
/// <param name="ParentShell">Side-menu parent when nested (e.g. Orders for Gift cards); null for top-level.</param>
/// <param name="RoutePath">Primary SPA route.</param>
/// <param name="FrontendPath">Repo-relative FE folder for API tracing.</param>
/// <param name="SourceDirs">Default code-scan roots (repo-relative).</param>
public sealed record AutomationUnitChoice(
    string Slug,
    string DisplayName,
    string? ParentShell,
    string RoutePath,
    string FrontendPath,
    IReadOnlyList<string> SourceDirs)
{
    public string Label => ParentShell is null
        ? DisplayName
        : $"{DisplayName} · under {ParentShell}";
}
