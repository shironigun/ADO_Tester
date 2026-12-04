using System.Text.Json;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using QaAutomation.Core.Configuration;
using QaAutomation.Infrastructure.QaLoop;

namespace QaAutomation.Tests;

/// <summary>INT-401 — seed impact-map from build-qa.yml; path sim selects Orders (+ deps).</summary>
public sealed class ImpactMapServiceTests
{
    [Fact]
    public void ParseIncludes_reads_service_style_paths()
    {
        const string yaml = """
            trigger:
              branches:
                include:
                - qa
              paths:
                include:
                - orders/src/*
                - shared/src/*
                - customer/src/*
                - store/src/*

            pool:
              vmImage: 'windows-latest'
            """;

        var includes = BuildQaPathIncludeParser.ParseIncludes(yaml);
        Assert.Equal(4, includes.Count);
        Assert.Contains("orders/src/*", includes);
        Assert.Contains("store/src/*", includes);
        Assert.DoesNotContain("qa", includes);
    }

    [Fact]
    public void Seed_and_simulate_selects_orders_for_service_and_deps()
    {
        var repo = Path.Combine(Path.GetTempPath(), "impact_repo_" + Guid.NewGuid().ToString("N"));
        var auto = Path.Combine(repo, "automation");
        var ordersYmlDir = Path.Combine(repo, "orders", "build");
        Directory.CreateDirectory(auto);
        Directory.CreateDirectory(ordersYmlDir);
        Directory.CreateDirectory(Path.Combine(auto, "resources"));

        File.WriteAllText(Path.Combine(ordersYmlDir, "build-qa.yml"), """
            trigger:
              paths:
                include:
                - orders/src/*
                - shared/src/*
                - customer/src/*
                - store/src/*
            pool:
              vmImage: ubuntu-latest
            """);

        try
        {
            var adapter = new ScriptPathAdapter(
                new StaticOptionsMonitor<QaLoopOptions>(new QaLoopOptions { AutomationRoot = auto }));
            var svc = new ImpactMapService(adapter, NullLogger<ImpactMapService>.Instance);

            var seed = svc.SeedFromBuildQa();
            Assert.Contains("orders", seed.UnitsSeeded);
            Assert.True(seed.PathPrefixCount >= 4);
            Assert.True(File.Exists(Path.Combine(auto, "resources", "impact-map.json")));

            var ordersHit = svc.Simulate(["orders/src/Shop.Orders/Orders/OrderService.cs"]);
            Assert.False(ordersHit.UsedSmokeFallback);
            Assert.Contains("@orders", ordersHit.SelectedTags);
            // gift-cards is a nested, first-class unit built by the same orders/build/build-qa.yml, so a change to
            // the shared Orders service selects both units' tests.
            Assert.Equal("@gift-cards|@orders", ordersHit.Grep);

            // A change only in the gift-cards frontend selects gift-cards alone.
            var giftCardsHit = svc.Simulate(["storefront/src/components/gift-cards/GiftCardList.tsx"]);
            Assert.Equal("@gift-cards", giftCardsHit.Grep);

            var sharedHit = svc.Simulate(["shared/src/Shop.Shared/Foo.cs"]);
            Assert.Contains("@orders", sharedHit.SelectedTags);

            var feHit = svc.Simulate(["storefront/src/components/orders/OrderList.tsx"]);
            Assert.Contains("@orders", feHit.SelectedTags);

            var unrelated = svc.Simulate(["docs/readme.md"]);
            Assert.True(unrelated.UsedSmokeFallback);
            Assert.Equal("@smoke", unrelated.Grep);
        }
        finally
        {
            try { Directory.Delete(repo, true); } catch { /* ignore */ }
        }
    }

    [Fact]
    public void Seed_messaging_unit_without_empty_module_scaffold()
    {
        var repo = Path.Combine(Path.GetTempPath(), "impact_msg_" + Guid.NewGuid().ToString("N"));
        var auto = Path.Combine(repo, "automation");
        Directory.CreateDirectory(Path.Combine(repo, "orders", "build"));
        Directory.CreateDirectory(Path.Combine(repo, "messaging", "build"));
        Directory.CreateDirectory(Path.Combine(auto, "resources"));

        File.WriteAllText(Path.Combine(repo, "orders", "build", "build-qa.yml"), """
            trigger:
              paths:
                include:
                - orders/src/*
                - shared/src/*
            pool:
              vmImage: ubuntu-latest
            """);
        File.WriteAllText(Path.Combine(repo, "messaging", "build", "build-qa.yml"), """
            trigger:
              paths:
                include:
                - messaging/src/*
                - shared/src/*
                - customer/src/*
                - store/src/*
            pool:
              vmImage: ubuntu-latest
            """);

        try
        {
            var adapter = new ScriptPathAdapter(
                new StaticOptionsMonitor<QaLoopOptions>(new QaLoopOptions { AutomationRoot = auto }));
            var svc = new ImpactMapService(adapter, NullLogger<ImpactMapService>.Instance);

            var seed = svc.SeedFromBuildQa();
            Assert.Contains("orders", seed.UnitsSeeded);
            Assert.Contains("messaging", seed.UnitsSeeded);
            // No empty modules/messaging scaffold — only resources/impact-map.json
            Assert.False(Directory.Exists(Path.Combine(auto, "modules", "messaging")));

            var msgHit = svc.Simulate(["messaging/src/Shop.Messaging/Api/Foo.cs"]);
            Assert.Contains("@messaging", msgHit.SelectedTags);
            Assert.DoesNotContain("@orders", msgHit.SelectedTags);

            var feHit = svc.Simulate(["storefront/src/components/messaging/components/messenger.tsx"]);
            Assert.Contains("@messaging", feHit.SelectedTags);

            // Shared deps can hit both units once both are seeded
            var shared = svc.Simulate(["shared/src/X.cs"]);
            Assert.Contains("@orders", shared.SelectedTags);
            Assert.Contains("@messaging", shared.SelectedTags);
            Assert.Contains("|", shared.Grep);

            // Adapter can target messaging paths when a session later generates (still no pre-create)
            var spec = adapter.ApiSpecPath("messaging", Core.Models.TestLevel.Endpoint, "send-message");
            Assert.Contains(Path.Combine("modules", "messaging"), spec);
        }
        finally
        {
            try { Directory.Delete(repo, true); } catch { /* ignore */ }
        }
    }

    [Fact]
    public void Live_product_seed_selects_configured_units_when_env_set()
    {
        // Optional live check against a real product checkout + its private catalog — skip silently
        // unless both ADO_LIVE_AUTOMATION_ROOT and PRODUCT_CATALOG_FILE point at existing paths.
        var auto = Environment.GetEnvironmentVariable("ADO_LIVE_AUTOMATION_ROOT");
        var catalogFile = Environment.GetEnvironmentVariable(ProductCatalogOptions.FileEnvVar);
        if (string.IsNullOrWhiteSpace(auto) || !Directory.Exists(auto)
            || string.IsNullOrWhiteSpace(catalogFile) || !File.Exists(catalogFile))
            return;

        using var doc = System.Text.Json.JsonDocument.Parse(File.ReadAllText(catalogFile));
        var catalog = doc.RootElement.GetProperty(ProductCatalogOptions.SectionName)
            .Deserialize<ProductCatalogOptions>(new System.Text.Json.JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;
        Assert.NotEmpty(catalog.ImpactSeeds);

        var adapter = new ScriptPathAdapter(
            new StaticOptionsMonitor<QaLoopOptions>(new QaLoopOptions { AutomationRoot = auto }));
        var svc = new ImpactMapService(adapter, NullLogger<ImpactMapService>.Instance, Options.Create(catalog));
        var seed = svc.SeedFromBuildQa();
        foreach (var unit in catalog.ImpactSeeds.Select(s => s.Unit).Distinct())
            Assert.Contains(unit, seed.UnitsSeeded);
        // Each seed's service folder selects that seed's tag.
        foreach (var s in catalog.ImpactSeeds)
        {
            var serviceDir = s.BuildQaRelative.Split('/')[0];
            Assert.Contains(s.Tag, svc.Simulate([$"{serviceDir}/src/a.cs"]).SelectedTags);
        }
        Assert.Equal("@smoke", svc.Simulate(["unrelated/readme.md"]).Grep);
        // INT-501: seeding never empty-scaffolds a module folder for units after the first.
        foreach (var unit in catalog.ImpactSeeds.Skip(1).Select(s => s.Unit))
            Assert.False(Directory.Exists(Path.Combine(auto, "modules", unit)) && !Directory.EnumerateFileSystemEntries(Path.Combine(auto, "modules", unit)).Any(),
                $"INT-501 must not empty-scaffold modules/{unit}");
    }
}
