using QaAutomation.Core.Models;
using QaAutomation.Infrastructure.QaLoop;

namespace QaAutomation.Tests;

/// <summary>INT-202 — Orders-focused suite→unit map smoke (heuristic, no ADO/LLM).</summary>
public sealed class PlanSuiteUnitMapperTests
{
    [Fact]
    public void MapSuites_maps_orders_and_gift_cards_and_flags_unknown()
    {
        var suites = new List<AdoTestSuite>
        {
            new(1, "Root"),
            new(10, "Orders", ParentId: 1),
            new(11, "API", ParentId: 10),
            new(12, "Contracts", ParentId: 11),
            new(20, "Gift Cards", ParentId: 10),
            new(30, "Returns Review", ParentId: 1),
            new(40, "Misc Bucket", ParentId: 1),
        };

        // Use MapSuites via a thin throwaway — MatchUnit/BuildPath are internal static on the class.
        // Instantiate is heavy; call through a local helper that mirrors MapSuites by constructing
        // PlanSuiteUnitMapper is DI-heavy — test static MatchUnit + BuildPath + a local Map.
        var byId = suites.ToDictionary(s => s.Id);
        Assert.Equal("Root / Orders / API / Contracts", PlanSuiteUnitMapper.BuildPath(suites[3], byId));

        var (ordersUnit, ordersAmb, _) = PlanSuiteUnitMapper.MatchUnit("Orders", "Root / Orders");
        Assert.Equal("orders", ordersUnit);
        Assert.False(ordersAmb);

        var (gcUnit, gcAmb, _) = PlanSuiteUnitMapper.MatchUnit("Gift Cards", "Root / Orders / Gift Cards");
        Assert.Equal("gift-cards", gcUnit);
        Assert.False(gcAmb);

        var (drUnit, drAmb, _) = PlanSuiteUnitMapper.MatchUnit("Returns Review", "Root / Returns Review");
        Assert.Equal("returns-review", drUnit);
        Assert.False(drAmb);

        var (unkUnit, unkAmb, notes) = PlanSuiteUnitMapper.MatchUnit("Misc Bucket", "Root / Misc Bucket");
        Assert.Null(unkUnit);
        Assert.True(unkAmb);
        Assert.Contains("no alias", notes ?? "", StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void MapSuites_full_tree_persists_orders_path_entries()
    {
        // Exercise MapSuites without DI: construct with nulls is unsafe — use a stub factory path.
        // Instead build the map the same way MapSuites does (copy of logic via public MapSuites needs instance).
        // Create mapper with null-object stubs via Fake — simplest: new with NSubstitute-free manual fakes.
        var mapper = new PlanSuiteUnitMapper(
            ado: null!, llmFactory: null!, db: null!,
            log: Microsoft.Extensions.Logging.Abstractions.NullLogger<PlanSuiteUnitMapper>.Instance);

        var suites = new List<AdoTestSuite>
        {
            new(1, "Plan Root"),
            new(2, "Orders", 1),
            new(3, "Contracts", 2),
            new(4, "Endpoints", 2),
            new(5, "Weird Folder", 1),
        };

        var map = mapper.MapSuites(99, suites);
        Assert.Equal(99, map.TestPlanId);
        Assert.Equal(5, map.Entries.Count);

        var orders = map.Entries.Single(e => e.SuiteId == 2);
        Assert.Equal("orders", orders.AutomationUnit);
        Assert.False(orders.Ambiguous);

        var contracts = map.Entries.Single(e => e.SuiteId == 3);
        // Name "Contracts" alone won't match; path "Plan Root / Orders / Contracts" → orders via path
        Assert.Equal("orders", contracts.AutomationUnit);
        Assert.False(contracts.Ambiguous);

        var weird = map.Entries.Single(e => e.SuiteId == 5);
        Assert.True(weird.Ambiguous);
        Assert.Null(weird.AutomationUnit);
    }
}
