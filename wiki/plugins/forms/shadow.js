/*\
title: $:/plugins/tiddlywiki/forms/shadow.js
type: application/javascript
module-type: filteroperator

Comparing an ordinary tiddler with the shadow it overrides.

[<titles>forms-shadow-diff[]]
  For each input title that is both an ordinary tiddler and a shadow, the names
  of the fields whose values differ between the two. Nothing for a tiddler that
  is identical to its shadow, or that overrides no shadow.

[<titles>forms-shadow-field[<field>]]
  For each input title that is a shadow, the shadow's value of the field, as a
  string. Nothing for a title with no shadow.

What counts as a difference: the fields that record when and by whom a tiddler
was saved (created, modified, creator, modifier) and the ones a server adds
(revision, bag) are ignored, because opening a shadow in the editor and saving
it unchanged sets them and nothing else. A missing `type` and
`text/vnd.tiddlywiki` are the same thing, since that is the default the core
renders with, and saving through the editor writes it out explicitly.

The core can list a shadow's field names (`subtiddlerfields`) but not read
their values, hence this module.
\*/

"use strict";

var IGNORED = {created: true, modified: true, creator: true, modifier: true, revision: true, bag: true, title: true},
	DEFAULT_TYPE = "text/vnd.tiddlywiki";

function shadowOf(wiki, title) {
	var plugin = wiki.getShadowSource(title);
	return plugin ? wiki.getSubTiddler(plugin, title) : null;
}

function value(tiddler, field) {
	var v = tiddler.getFieldString(field) || "";
	return field === "type" && v === DEFAULT_TYPE ? "" : v;
}

exports["forms-shadow-diff"] = function(source, operator, options) {
	var results = [];
	source(function(tiddler, title) {
		var real = options.wiki.getTiddler(title),
			shadow = real && shadowOf(options.wiki, title);
		if(!shadow) {
			return;
		}
		var names = Object.create(null);
		Object.keys(real.fields).concat(Object.keys(shadow.fields)).forEach(function(name) {
			names[name] = true;
		});
		Object.keys(names).sort().forEach(function(name) {
			if(!IGNORED[name] && value(real, name) !== value(shadow, name)) {
				$tw.utils.pushTop(results, name);
			}
		});
	});
	return results;
};

exports["forms-shadow-field"] = function(source, operator, options) {
	var results = [];
	source(function(tiddler, title) {
		var shadow = shadowOf(options.wiki, title);
		if(shadow) {
			results.push(shadow.getFieldString(operator.operand) || "");
		}
	});
	return results;
};
