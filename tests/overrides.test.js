/*
Ordinary tiddlers that override a shadow from the wiki's own plugins: the
comparison in forms (shadow.js), the three groups nhn sorts them into
(overrides.tid), and the Anomalier section that offers to remove them.

Every test makes its own overrides on a scratch wiki, because the snapshot
deliberately carries none (see the README) and because the page's buttons
delete what they find.
*/

"use strict";

var h = require("./harness.js"),
	assert = h.assert;

var STEPS = "$:/plugins/intertwingled-innovations/nhn/config/delivery-steps";

/* Save a shadow as an ordinary tiddler, as the editor would, with extra fields. */
function override(w, title, fields) {
	var wiki = w.$tw.wiki,
		shadow = wiki.getSubTiddler(wiki.getShadowSource(title), title);
	assert.ok(shadow, title + " is not a shadow, so this proves nothing");
	wiki.addTiddler(new w.$tw.Tiddler(shadow, {
		type: shadow.fields.type || "text/vnd.tiddlywiki",
		created: new Date(), modified: new Date(), revision: "7", bag: "default"
	}, fields || {}));
}

function isOverridden(w, title) {
	return w.$tw.wiki.tiddlerExists(title) && w.$tw.wiki.isShadowTiddler(title);
}

h.suite("Shadow comparison");

h.test("a copy saved unchanged is identical to its shadow", function() {
	var w = h.scratchWiki();
	override(w, "Arkiv");
	assert.deepEqual(w.filter("[[Arkiv]forms-shadow-diff[]]"), [],
		"save timestamps, server fields or an explicit default type counted as a difference");
});

h.test("a changed tag or text is reported by field", function() {
	var w = h.scratchWiki();
	override(w, "Arkiv", {tags: "[[Divisjon Helsepersonell]]"});
	override(w, "Ny", {text: "Endret tekst"});
	assert.deepEqual(w.filter("[[Arkiv]forms-shadow-diff[]]"), ["tags"]);
	assert.deepEqual(w.filter("[[Ny]forms-shadow-diff[]]"), ["text"]);
});

h.test("a tiddler that overrides nothing has no difference and no shadow fields", function() {
	var w = h.scratchWiki();
	w.addTiddler({title: "Test Vanlig Tiddler", text: "x"});
	assert.deepEqual(w.filter("[[Test Vanlig Tiddler]forms-shadow-diff[]]"), []);
	assert.deepEqual(w.filter("[[Test Vanlig Tiddler]forms-shadow-field[text]]"), []);
	assert.deepEqual(w.filter("[[Ny]forms-shadow-field[title]]"), ["Ny"]);
});

h.suite("Overrides of the plugins' tiddlers");

h.test("overrides are sorted into identical, changed pages and changed system tiddlers", function() {
	var w = h.scratchWiki();
	override(w, "Arkiv");
	override(w, "Sammendrag", {tags: "[[Divisjon Helsepersonell]]"});
	override(w, STEPS, {text: "nhn-delivery-step-service"});
	assert.deepEqual(w.filter("[function[nhn-overrides-identical]]"), ["Arkiv"]);
	assert.deepEqual(w.filter("[function[nhn-overrides-changed-pages]]"), ["Sammendrag"]);
	assert.deepEqual(w.filter("[function[nhn-overrides-changed-system]]"), [STEPS]);
});

h.test("an ordinary tiddler that shadows nothing is not an override", function() {
	var w = h.scratchWiki();
	w.addTiddler({title: "Test Vanlig Side", text: "x"});
	assert.ok(w.filter("[function[nhn-overrides]]").indexOf("Test Vanlig Side") === -1);
});

h.suite("Anomalier: overridden plugin tiddlers");

h.test("removing the identical copies restores the shadows and leaves changed ones alone", function() {
	var w = h.scratchWiki();
	override(w, "Arkiv");
	override(w, "Ny");
	override(w, "Sammendrag", {tags: "[[Divisjon Helsepersonell]]"});
	override(w, STEPS, {text: "nhn-delivery-step-service"});
	var clicked = w.clickButtons("{{Anomalier}}", "Fjern alle");
	assert.equal(clicked, 1, "expected one bulk button, clicked " + clicked);
	assert.ok(!isOverridden(w, "Arkiv") && !isOverridden(w, "Ny"), "an identical copy survived");
	assert.ok(w.$tw.wiki.isShadowTiddler("Arkiv") && w.exists("Arkiv"), "the shadow did not show through");
	assert.ok(isOverridden(w, "Sammendrag"), "a changed page was removed by the bulk button");
	assert.ok(isOverridden(w, STEPS), "a changed setting was removed by the bulk button");
});

h.test("each identical copy has a button of its own", function() {
	var w = h.scratchWiki();
	override(w, "Arkiv");
	override(w, "Ny");
	assert.equal(w.clickButtons("{{Anomalier}}", "Fjern kopien"), 2);
	assert.deepEqual(w.filter("[function[nhn-overrides]]"), []);
});

h.test("a changed page shows what differs, and can be restored", function() {
	var w = h.scratchWiki();
	override(w, "Sammendrag", {tags: "[[Divisjon Helsepersonell]]", text: "Lokal tekst"});
	var html = w.render("{{Anomalier}}");
	assert.ok(/Sammendrag<\/a>\s*— forskjellig i:\s*tags, text/.test(html.replace(/&#32;/g, " ")) ||
		html.indexOf("tags, text") !== -1, "the differing fields are not shown");
	assert.ok(html.indexOf("Lokal tekst") !== -1, "the text difference is not shown");
	assert.equal(w.clickButtons("{{Anomalier}}", "Gjenopprett pluginversjonen"), 1);
	assert.ok(!isOverridden(w, "Sammendrag"), "the changed page was not restored");
});

h.test("changed settings are listed but offer no button", function() {
	var w = h.scratchWiki();
	override(w, STEPS, {text: "nhn-delivery-step-service"});
	var html = w.render("{{Anomalier}}");
	assert.ok(html.indexOf(STEPS) !== -1, "the changed setting is not listed");
	assert.equal(w.clickButtons("{{Anomalier}}", "Gjenopprett pluginversjonen"), 0);
	assert.equal(w.clickButtons("{{Anomalier}}", "Fjern"), 0);
	assert.ok(isOverridden(w, STEPS));
});

h.suite("Anomalier: deliveries");

h.test("deliveries reaching two services, or tagged with a delivery, are listed", function() {
	var w = h.scratchWiki();
	w.addTiddler({title: "Test Divisjon", tags: "Divisjon"});
	w.addTiddler({title: "Test Tjeneste A", tags: "[[Ekstern tjeneste]] [[Test Divisjon]]"});
	w.addTiddler({title: "Test Tjeneste B", tags: "[[Ekstern tjeneste]] [[Test Divisjon]]"});
	w.addTiddler({title: "Test Lev To", tags: "Leveranse 2026 Mai [[Test Tjeneste A]] [[Test Tjeneste B]]"});
	w.addTiddler({title: "Test Lev Under Lev", tags: "Leveranse 2026 Mai [[Test Lev To]]"});
	var html = w.render("{{Anomalier}}");
	assert.ok(html.indexOf("Test Lev To") !== -1 && html.indexOf("Test Tjeneste B") !== -1,
		"the ambiguous delivery is not listed with its services");
	assert.ok(html.indexOf("Test Lev Under Lev") !== -1, "the delivery under a delivery is not listed");
});
