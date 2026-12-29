<!--- Independent exercise. All stock counts are fictional. --->
<cfscript>
/**
 * Plan a whole order from one location. Never mutate the caller's inventory.
 * Rank eligible locations by lead time, then shipping cost, then stable ID.
 */
function planOrder(required array lines, required array sites) {
	var demand = {};
	if (!arrayLen(arguments.lines)) {
		throw(type="Routing.InvalidOrder", message="At least one line is required");
	}
	for (var item in arguments.lines) {
		var sku = uCase(trim(item.sku));
		if (!reFind("^[A-Z0-9-]{1,32}$", sku) ||
			!isValid("integer", item.qty) || item.qty < 1) {
			throw(type="Routing.InvalidOrder", message="Check SKU and quantity");
		}
		if (!structKeyExists(demand, sku)) demand[sku] = 0;
		demand[sku] += item.qty;
	}
	var choices = [];
	var gaps = {};
	for (var site in arguments.sites) {
		var missing = {};
		for (var code in demand) {
			var available = 0;
			if (structKeyExists(site.stock, code)) {
				var row = site.stock[code];
				if (!isValid("integer", row.onHand) || !isValid("integer", row.held)
					|| row.onHand < 0 || row.held < 0) {
					throw(type="Routing.InvalidStock", message="Invalid count at " & site.id);
				}
				available = max(0, row.onHand - row.held);
			}
			if (available < demand[code]) missing[code] = demand[code] - available;
		}
		if (structIsEmpty(missing)) {
			arrayAppend(choices, site);
		} else {
			gaps[site.id] = missing;
		}
	}
	if (!arrayLen(choices)) return {decision="review", shortages=gaps};
	arraySort(choices, function(a,b) {
		if (a.days != b.days) return a.days - b.days;
		if (a.cents != b.cents) return a.cents - b.cents;
		return compare(a.id,b.id);
	});
	return {decision="route", location=choices[1].id, units=demand, shortages=gaps};
}

function verify(required boolean condition, required string label) {
	if (!arguments.condition) throw(type="Routing.CheckFailed", message=arguments.label);
}

sites = [
	{id="bay", days=1, cents=450, stock={K1={onHand=5,held=3}}},
	{id="hill", days=2, cents=600, stock={K1={onHand=8,held=1}}},
	{id="lake", days=2, cents=500, stock={K1={onHand=6,held=1}}}
];
orderLines = [{sku="k1",qty=2},{sku=" K1 ",qty=1}];
result = planOrder(orderLines, sites);
verify(result.units.K1 == 3, "Combine duplicate lines");
verify(result.shortages.bay.K1 == 1, "Subtract reservations");
verify(result.location == "lake", "Choose the cheaper eligible site");
verify(planOrder([{sku="K1",qty=2}],sites).location == "bay", "Prefer speed");
verify(planOrder([{sku="X9",qty=1}],sites).decision == "review", "Unknown SKU");
verify(planOrder([{sku="K1",qty=9}],sites).decision == "review", "No split shipments");
rejected = false;
try {
	planOrder([{sku="K1",qty=0}],sites);
} catch (Routing.InvalidOrder problem) {
	rejected = true;
}
verify(rejected, "Reject zero quantities");
</cfscript>
<cfcontent type="application/json; charset=utf-8" reset="true">
<cfoutput>#serializeJSON(result)#</cfoutput>
