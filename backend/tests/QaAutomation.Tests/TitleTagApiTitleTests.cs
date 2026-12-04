using QaAutomation.Infrastructure.Agents;
using Xunit;

namespace QaAutomation.Tests;

public sealed class TitleTagApiTitleTests
{
    [Fact]
    public void BuildApiTitle_matches_house_format_with_pending_tag()
    {
        var title = TitleTag.BuildApiTitle(
            "orders", "Create Order", "Contract",
            "POST /orders/{orderId}/items/{itemId} - response shape matches schema");

        Assert.Equal(
            "[<tcId-pending>] Orders - Create Order - Contract - POST /orders/{orderId}/items/{itemId} - response shape matches schema",
            title);
    }

    [Fact]
    public void ResolveFeatureName_prefers_FRS_alias_when_api_matches()
    {
        var ctx = """
            ## Features and suggested packs
            [{"id":"order-create","aliases":["Create Order"],"apis":["POST /orders/{orderId}/items/{itemId}"]}]
            """;
        var feature = TitleTag.ResolveFeatureName(
            "POST", "/orders/{orderId}/items/{itemId}", ctx);
        Assert.Equal("Create Order", feature);
    }

    [Fact]
    public void ResolveFeatureName_infers_from_route_when_no_FRS_match()
    {
        var feature = TitleTag.ResolveFeatureName("POST", "/orders/{id}/orderItems", null);
        Assert.Equal("Create Order Items", feature);
    }

    [Fact]
    public void BuildApiTitle_endpoint_uses_case_index_tag()
    {
        var title = TitleTag.BuildApiTitle(
            "orders", "Create Order", "Endpoint",
            "POST /orders - returns 401 when the bearer token is missing",
            caseIndex: 1);
        Assert.StartsWith("[<tcId-pending:1>]", title);
        Assert.Contains("Orders - Create Order - Endpoint - POST /orders - returns 401", title);
    }
}
