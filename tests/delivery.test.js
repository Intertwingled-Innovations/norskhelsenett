/*
The shared rule for where a delivery belongs (nhn-delivery-place, in
wiki/plugins/nhn/delivery-service.tid): service, else Resultat → its Målsetting's
service, else Målsetting → its service, else division, else nowhere. One place
per delivery, with year versions resolved by the delivery's own year.

Every case builds its own "Test …" tiddlers on the fixture wiki and removes
them again, so the snapshot can change under these tests without moving them.
*/

"use strict";

var h = require("./harness.js"),
	assert = h.assert;

var STEPS = "$:/plugins/intertwingled-innovations/nhn/config/delivery-steps",
	SERVICE_A = "Test Tjeneste Med Eier",
	SERVICE_B = "Test Tjeneste Uten Eier",
	OBJECTIVE_A = "Test Gruppetest Målsetting A",	// tagged SERVICE_A
	OBJECTIVE_B = "Test Gruppetest Målsetting B",	// tagged SERVICE_B
	RESULT_B = "Test Gruppetest Resultat B",		// tagged OBJECTIVE_B
	DIVISION = "Test Divisjon";

/* Add tiddlers, run fn, and remove them again whatever happens. */
function withTiddlers(w, tiddlers, fn) {
	tiddlers.forEach(function(t) { w.addTiddler(t); });
	try {
		return fn();
	} finally {
		tiddlers.forEach(function(t) { w.$tw.wiki.deleteTiddler(t.title); });
	}
}

function delivery(title, tags) {
	return {title: title, tags: "Leveranse 2026 Juni " + tags, text: "Fixture delivery"};
}

function place(w, title) {
	return w.project("nhn-delivery-place", title);
}

h.suite("Delivery placement: the chain");

h.test("a delivery tagged with a service is placed under it", function() {
	var w = h.fixtureWiki();
	withTiddlers(w, [delivery("Test Lev Direkte", "[[" + SERVICE_A + "]]")], function() {
		assert.deepEqual(place(w, "Test Lev Direkte"), [SERVICE_A]);
		assert.deepEqual(w.project("nhn-delivery-service", "Test Lev Direkte"), [SERVICE_A]);
		assert.deepEqual(w.project("nhn-delivery-division", "Test Lev Direkte"), []);
	});
});

h.test("a delivery tagged with a result climbs to its objective's service", function() {
	var w = h.fixtureWiki();
	withTiddlers(w, [delivery("Test Lev Resultat", "[[" + RESULT_B + "]]")], function() {
		assert.deepEqual(place(w, "Test Lev Resultat"), [SERVICE_B]);
	});
});

h.test("a delivery tagged with an objective is placed under its service", function() {
	var w = h.fixtureWiki();
	withTiddlers(w, [delivery("Test Lev Mål", "[[" + OBJECTIVE_A + "]]")], function() {
		assert.deepEqual(place(w, "Test Lev Mål"), [SERVICE_A]);
	});
});

h.test("a delivery tagged only with a division is placed under the division, with no service", function() {
	var w = h.fixtureWiki();
	withTiddlers(w, [delivery("Test Lev Divisjon", "[[" + DIVISION + "]]")], function() {
		assert.deepEqual(place(w, "Test Lev Divisjon"), [DIVISION]);
		assert.deepEqual(w.project("nhn-delivery-division", "Test Lev Divisjon"), [DIVISION]);
		assert.deepEqual(w.project("nhn-delivery-service", "Test Lev Divisjon"), []);
	});
});

h.test("a delivery with none of them has no place", function() {
	var w = h.fixtureWiki();
	withTiddlers(w, [delivery("Test Lev Ingenting", "[[Test Team Uten Betydning]]")], function() {
		assert.deepEqual(place(w, "Test Lev Ingenting"), []);
		assert.deepEqual(w.project("nhn-delivery-group", "Test Lev Ingenting"), ["(Uten tjeneste)"]);
	});
});

h.test("the first step that finds something decides", function() {
	var w = h.fixtureWiki();
	withTiddlers(w, [
		// a service beats a result that leads elsewhere
		delivery("Test Lev Tjeneste Og Resultat", "[[" + SERVICE_A + "]] [[" + RESULT_B + "]]"),
		// a result beats an objective that leads elsewhere
		delivery("Test Lev Resultat Og Mål", "[[" + RESULT_B + "]] [[" + OBJECTIVE_A + "]]"),
		// an objective beats a division
		delivery("Test Lev Mål Og Divisjon", "[[" + OBJECTIVE_A + "]] [[" + DIVISION + "]]")
	], function() {
		assert.deepEqual(place(w, "Test Lev Tjeneste Og Resultat"), [SERVICE_A]);
		assert.deepEqual(place(w, "Test Lev Resultat Og Mål"), [SERVICE_B]);
		assert.deepEqual(place(w, "Test Lev Mål Og Divisjon"), [SERVICE_A]);
	});
});

h.test("a result with no objective falls back to its own service tag", function() {
	var w = h.fixtureWiki();
	withTiddlers(w, [
		{title: "Test Resultat Foreldreløs", tags: "Resultat 2026 [[" + SERVICE_A + "]]"},
		delivery("Test Lev Via Foreldreløs", "[[Test Resultat Foreldreløs]]")
	], function() {
		assert.deepEqual(place(w, "Test Lev Via Foreldreløs"), [SERVICE_A]);
	});
});

h.test("a delivery never sits under another delivery", function() {
	var w = h.fixtureWiki();
	withTiddlers(w, [
		delivery("Test Lev Forelder", "[[" + SERVICE_A + "]]"),
		delivery("Test Lev Barn", "[[Test Lev Forelder]]")
	], function() {
		assert.deepEqual(place(w, "Test Lev Barn"), [],
			"the parent delivery's service was inherited");
		assert.ok(w.filter("[function[nhn-deliveries-under-delivery]]").indexOf("Test Lev Barn") !== -1,
			"Anomalier does not list a delivery tagged with another delivery");
		assert.ok(w.filter("[function[nhn-deliveries-under-delivery]]").indexOf("Test Lev Forelder") === -1);
	});
});

h.suite("Delivery placement: one service, and year versions");

h.test("a year version wins for a delivery of its year, the base tiddler otherwise", function() {
	var w = h.fixtureWiki();
	// The base is tagged with both years, as NHN's are, so year tags alone
	// cannot tell it from its year version: the title must.
	withTiddlers(w, [
		{title: "Test Tiltak", tags: "[[Ekstern tjeneste]] [[" + DIVISION + "]] 2025 2026"},
		{title: "Test Tiltak 2025", tags: "[[Ekstern tjeneste]] [[" + DIVISION + "]] 2025"},
		{title: "Test Lev 2025", tags: "Leveranse 2025 Mai [[Test Tiltak]] [[Test Tiltak 2025]]"},
		{title: "Test Lev 2026", tags: "Leveranse 2026 Mai [[Test Tiltak]] [[Test Tiltak 2025]]"}
	], function() {
		assert.deepEqual(place(w, "Test Lev 2025"), ["Test Tiltak 2025"]);
		assert.deepEqual(place(w, "Test Lev 2026"), ["Test Tiltak"]);
		assert.deepEqual(w.project("nhn-delivery-ambiguous", "Test Lev 2025"), [],
			"a year version resolved by its year was reported as ambiguous");
		assert.deepEqual(w.project("nhn-delivery-ambiguous", "Test Lev 2026"), []);
	});
});

h.test("two different services stay one place, and are reported", function() {
	var w = h.fixtureWiki();
	withTiddlers(w, [delivery("Test Lev To Tjenester", "[[" + SERVICE_B + "]] [[" + SERVICE_A + "]]")], function() {
		// the first by title, whatever the tag order, so the placement is stable
		assert.deepEqual(place(w, "Test Lev To Tjenester"), [SERVICE_A]);
		assert.ok(w.filter("[function[nhn-deliveries-ambiguous]]").indexOf("Test Lev To Tjenester") !== -1,
			"Anomalier does not list a delivery that reaches two services");
	});
});

h.suite("Delivery placement: configuration and consumers");

h.test("every configured step is a function the rule can call", function() {
	var w = h.wiki(),
		steps = w.$tw.utils.parseStringArray(w.$tw.wiki.getTiddlerText(STEPS));
	assert.ok(steps.length >= 4, "the step list is suspiciously short");
	steps.forEach(function(step) {
		assert.ok(w.isFunction(step), step + " is not a defined function, so it would pass every tiddler through");
	});
});

h.test("the chain is data: an override changes it, and deleting the override restores it", function() {
	var w = h.fixtureWiki();
	withTiddlers(w, [delivery("Test Lev Kun Resultat", "[[" + RESULT_B + "]]")], function() {
		assert.deepEqual(place(w, "Test Lev Kun Resultat"), [SERVICE_B]);
		w.addTiddler({title: STEPS, type: "text/plain",
			text: "nhn-delivery-step-service nhn-delivery-step-objective nhn-delivery-step-division"});
		try {
			assert.deepEqual(place(w, "Test Lev Kun Resultat"), [], "the override was ignored");
		} finally {
			w.$tw.wiki.deleteTiddler(STEPS);
		}
		assert.ok(w.$tw.wiki.isShadowTiddler(STEPS), "the default step list is not a shadow");
		assert.deepEqual(place(w, "Test Lev Kun Resultat"), [SERVICE_B], "the default was not restored");
	});
});

h.test("the report's place map agrees with the rule, and holds each delivery once", function() {
	var w = h.wiki(),
		deliveries = w.filter("[function[nhn-deliveries]]"),
		map = JSON.parse(w.first("[function[nhn-report-by-place],<s>]",
			{s: w.$tw.utils.stringifyList(deliveries)})),
		seen = {};
	assert.ok(deliveries.length > 100, "the snapshot has suspiciously few deliveries");
	Object.keys(map).forEach(function(key) {
		w.$tw.utils.parseStringArray(map[key]).forEach(function(d) {
			assert.ok(!seen[d], d + " appears under both " + seen[d] + " and " + key);
			seen[d] = key;
			var placed = place(w, d);
			assert.deepEqual(placed.length ? placed[0] : "(Uten tjeneste)", key,
				d + ": the map and the rule disagree");
		});
	});
	assert.equal(Object.keys(seen).length, deliveries.length, "the map lost some deliveries");
});

h.test("Sammendrag groups deliveries by the rule: services, then divisions, then none", function() {
	var w = h.fixtureWiki(),
		key = function(group) { return w.first("[function[nhn-delivery-group-sortkey]]", {currentTiddler: group}); };
	withTiddlers(w, [delivery("Test Lev Gruppe", "[[" + RESULT_B + "]]")], function() {
		assert.deepEqual(w.project("nhn-delivery-group", "Test Lev Gruppe"), [SERVICE_B],
			"Sammendrag would not place a result-tagged delivery under its service");
	});
	assert.ok(key(SERVICE_A) < key(DIVISION) && key(DIVISION) < key("(Uten tjeneste)"),
		"the group order is not services, divisions, then none");
	var views = w.data("$:/plugins/intertwingled-innovations/nhn/summary-views"),
		leveranser = views.filter(function(v) { return v.caption === "Leveranser"; })[0];
	leveranser.orderings.forEach(function(o) {
		assert.ok(o.groups.indexOf("nhn-delivery-group") !== -1 && o.groups.indexOf("nhn-service-group") === -1,
			o.caption + " does not group deliveries by the shared rule");
	});
});
