namespace QaAutomation.Core.Configuration;

/// <summary>
/// Product-specific unit map: the automation-unit catalog (Plan suite aliases + New Scan entries) and
/// the impact-map seeds. Committed code ships a FICTIONAL online-store default; a real product's values
/// live in a git-ignored JSON file (default <c>config/product-catalog.local.json</c>, or the path in
/// env <c>PRODUCT_CATALOG_FILE</c>) holding a <c>ProductCatalog</c> section — see
/// <c>config/product-catalog.example.json</c>. Any list left empty keeps the built-in default.
/// </summary>
public sealed class ProductCatalogOptions
{
    public const string SectionName = "ProductCatalog";

    /// <summary>Env var naming the catalog JSON file (absolute, or relative to the repo root).</summary>
    public const string FileEnvVar = "PRODUCT_CATALOG_FILE";

    /// <summary>Default git-ignored catalog file, relative to the repo root.</summary>
    public const string DefaultLocalFile = "config/product-catalog.local.json";

    /// <summary>Slug → alias tokens used to map ADO Test Plan suites onto units.</summary>
    public List<UnitAliasConfig> Units { get; set; } = [];

    /// <summary>Units offered in New Scan.</summary>
    public List<UnitChoiceConfig> Selectable { get; set; } = [];

    /// <summary>Impact-map seeds (one per unit read from a service <c>build-qa.yml</c>).</summary>
    public List<ImpactSeedConfig> ImpactSeeds { get; set; } = [];
}

public sealed class UnitAliasConfig
{
    public string Slug { get; set; } = "";
    public List<string> Aliases { get; set; } = [];
}

public sealed class UnitChoiceConfig
{
    public string Slug { get; set; } = "";
    public string DisplayName { get; set; } = "";
    public string? ParentShell { get; set; }
    public string? RoutePath { get; set; }
    public string? FrontendPath { get; set; }
    public List<string> SourceDirs { get; set; } = [];
}

public sealed class ImpactSeedConfig
{
    /// <summary>Automation unit slug, e.g. <c>orders</c>.</summary>
    public string Unit { get; set; } = "";
    /// <summary>Playwright tag selected when a mapped path changes, e.g. <c>@orders</c>.</summary>
    public string Tag { get; set; } = "";
    /// <summary>Repo-relative service pipeline file whose <c>trigger.paths.include</c> is read.</summary>
    public string BuildQaRelative { get; set; } = "";
    /// <summary>Curated FE/automation prefixes added on top of the YAML includes.</summary>
    public List<string> ExtraPathPrefixes { get; set; } = [];
    /// <summary>Contract-source hints written to the impact map.</summary>
    public List<string> ContractSources { get; set; } = [];
}
