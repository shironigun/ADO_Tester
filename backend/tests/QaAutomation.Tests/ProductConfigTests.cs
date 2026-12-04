using System.Text.Json;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using QaAutomation.Core.Configuration;
using QaAutomation.Core.Models;
using QaAutomation.Infrastructure.QaLoop;
using QaAutomation.Infrastructure.QaRuns;

namespace QaAutomation.Tests;

/// <summary>Product-specific data (unit catalog, impact seeds, login field name) comes from config;
/// committed defaults are a fictional online store.</summary>
public sealed class ProductConfigTests
{
    [Fact]
    public void Catalog_defaults_are_used_when_nothing_is_configured()
    {
        var empty = new ProductCatalogOptions();
        Assert.Empty(AutomationUnitCatalog.UnitsFrom(empty));
        Assert.Empty(AutomationUnitCatalog.SelectableFrom(empty));
        Assert.Contains(AutomationUnitCatalog.DefaultUnits, u => u.Slug == "orders");
        Assert.Contains(AutomationUnitCatalog.DefaultSelectable, u => u.Label == "Gift cards · under Orders");
    }

    [Fact]
    public void Catalog_builds_units_and_choices_from_config()
    {
        var opts = new ProductCatalogOptions
        {
            Units = [new() { Slug = "widgets", Aliases = ["widgets", "widget", " "] }, new() { Slug = " " }],
            Selectable =
            [
                new() { Slug = "widgets", DisplayName = "Widgets", RoutePath = "/widgets",
                        FrontendPath = "src/components/widgets", SourceDirs = ["src/components/widgets"] },
                new() { Slug = "gadgets", ParentShell = "Widgets" },
            ],
        };

        var units = AutomationUnitCatalog.UnitsFrom(opts);
        var (slug, aliases) = Assert.Single(units);
        Assert.Equal("widgets", slug);
        Assert.Equal(new[] { "widgets", "widget" }, aliases);

        var choices = AutomationUnitCatalog.SelectableFrom(opts);
        Assert.Equal(2, choices.Count);
        Assert.Equal("Widgets", choices[0].Label);
        Assert.Equal("gadgets · under Widgets", choices[1].Label);   // blank DisplayName → slug
    }

    [Fact]
    public void Catalog_section_binds_from_the_example_json_shape()
    {
        const string json = """
            { "ProductCatalog": {
                "Units": [ { "Slug": "orders", "Aliases": ["orders"] } ],
                "ImpactSeeds": [ { "Unit": "orders", "Tag": "@orders", "BuildQaRelative": "orders/build/build-qa.yml",
                                   "ExtraPathPrefixes": ["storefront/src/components/orders"], "ContractSources": [] } ]
            } }
            """;
        using var doc = JsonDocument.Parse(json);
        var opts = doc.RootElement.GetProperty(ProductCatalogOptions.SectionName)
            .Deserialize<ProductCatalogOptions>()!;
        Assert.Equal("orders", Assert.Single(opts.Units).Slug);
        Assert.Equal("@orders", Assert.Single(opts.ImpactSeeds).Tag);
    }

    [Fact]
    public void Committed_example_catalog_mirrors_the_builtin_defaults()
    {
        string? path = null;
        for (var dir = new DirectoryInfo(AppContext.BaseDirectory); dir is not null; dir = dir.Parent)
        {
            var candidate = Path.Combine(dir.FullName, "config", "product-catalog.example.json");
            if (File.Exists(candidate)) { path = candidate; break; }
        }
        Assert.NotNull(path);

        using var doc = JsonDocument.Parse(File.ReadAllText(path!));
        var opts = doc.RootElement.GetProperty(ProductCatalogOptions.SectionName).Deserialize<ProductCatalogOptions>()!;

        Assert.Equal(
            AutomationUnitCatalog.DefaultUnits.Select(u => $"{u.Slug}={string.Join("|", u.Aliases)}"),
            AutomationUnitCatalog.UnitsFrom(opts).Select(u => $"{u.Slug}={string.Join("|", u.Aliases)}"));
        Assert.Equal(
            AutomationUnitCatalog.DefaultSelectable.Select(c => $"{c.Label}|{c.RoutePath}|{c.FrontendPath}|{string.Join(",", c.SourceDirs)}"),
            AutomationUnitCatalog.SelectableFrom(opts).Select(c => $"{c.Label}|{c.RoutePath}|{c.FrontendPath}|{string.Join(",", c.SourceDirs)}"));
        Assert.Equal(
            ImpactMapService.DefaultUnitSeeds.Select(s => $"{s.Unit}|{s.Tag}|{s.BuildQaRelative}|{string.Join(",", s.ExtraPathPrefixes)}|{string.Join(",", s.ContractSources)}"),
            opts.ImpactSeeds.Select(s => $"{s.Unit}|{s.Tag}|{s.BuildQaRelative}|{string.Join(",", s.ExtraPathPrefixes)}|{string.Join(",", s.ContractSources)}"));
    }

    [Fact]
    public void ImpactMap_uses_configured_seeds_instead_of_defaults()
    {
        var repo = Path.Combine(Path.GetTempPath(), "impact_cfg_" + Guid.NewGuid().ToString("N"));
        var auto = Path.Combine(repo, "automation");
        Directory.CreateDirectory(Path.Combine(repo, "widgets", "build"));
        Directory.CreateDirectory(Path.Combine(repo, "orders", "build"));
        Directory.CreateDirectory(Path.Combine(auto, "resources"));
        const string yml = """
            trigger:
              paths:
                include:
                - widgets/src/*
            """;
        File.WriteAllText(Path.Combine(repo, "widgets", "build", "build-qa.yml"), yml);
        File.WriteAllText(Path.Combine(repo, "orders", "build", "build-qa.yml"), yml);

        try
        {
            var catalog = new ProductCatalogOptions
            {
                ImpactSeeds = [new() { Unit = "widgets", BuildQaRelative = "widgets/build/build-qa.yml" }],
            };
            var adapter = new ScriptPathAdapter(
                new StaticOptionsMonitor<QaLoopOptions>(new QaLoopOptions { AutomationRoot = auto }));
            var svc = new ImpactMapService(adapter, NullLogger<ImpactMapService>.Instance, Options.Create(catalog));

            var seed = svc.SeedFromBuildQa();
            Assert.Equal(new[] { "widgets" }, seed.UnitsSeeded);                  // default "orders" seed not used
            Assert.Equal(new[] { "@widgets" }, svc.Simulate(["widgets/src/a.cs"]).SelectedTags);   // blank Tag → "@" + unit
        }
        finally
        {
            try { Directory.Delete(repo, true); } catch { /* ignore */ }
        }
    }

    [Fact]
    public void Api_generator_prompts_substitute_the_profile_fixture_token()
    {
        var env = Environment.GetEnvironmentVariable("PROMPT_PROFILE_FIXTURE");
        var expected = string.IsNullOrWhiteSpace(env) ? "targetProfile" : env;
        foreach (var prompt in new[]
                 {
                     Infrastructure.Agents.AgentPrompts.ContractGeneratorSystem,
                     Infrastructure.Agents.AgentPrompts.EndpointGeneratorSystem,
                     Infrastructure.Agents.AgentPrompts.WorkflowGeneratorSystem,
                 })
        {
            Assert.DoesNotContain("{{PROFILE_FIXTURE}}", prompt);
            Assert.Contains($"{{ api, {expected} }}", prompt);
        }
    }

    [Fact]
    public void Login_body_uses_neutral_account_field_by_default()
    {
        var body = AutomationAuthenticator.BuildLoginBody(new AutomationAuthOptions
        {
            AuthAccountId = "42", AuthUsername = "qa", AuthPassword = "pw",
        });
        Assert.Equal(new[] { "accountId", "userName", "password", "token" }, body.Keys);
        Assert.Equal("42", body["accountId"]);
        Assert.Equal("", body["token"]);
    }

    [Fact]
    public void Login_body_account_field_name_is_configurable()
    {
        var body = AutomationAuthenticator.BuildLoginBody(new AutomationAuthOptions
        {
            AccountIdFieldName = "tenantId", AuthAccountId = "42", AuthUsername = "qa", AuthPassword = "pw",
        });
        Assert.Equal(new[] { "tenantId", "userName", "password", "token" }, body.Keys);
        Assert.Equal("""{"tenantId":"42","userName":"qa","password":"pw","token":""}""",
            JsonSerializer.Serialize(body, new JsonSerializerOptions(JsonSerializerDefaults.Web)));
    }
}
