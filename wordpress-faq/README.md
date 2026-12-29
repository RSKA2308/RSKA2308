# Editor FAQ Cards

A WordPress plugin for a support team maintaining delivery and return policies. Editors change an answer once and reuse it across pages. The front end uses native HTML disclosures without JavaScript.

[Plugin source](editor-faq.php) · [WP-CLI integration checks](check.php)

## Try it on a development site

1. Copy only `editor-faq.php` into `wp-content/plugins/editor-faq/` and activate **Editor FAQ Cards**. Use WordPress 6.4+ and PHP 8.1+.
2. In **FAQ entries**, add a question as the title and an answer as ordinary text or static HTML. Assign the topic slug `delivery` and publish. Lower page order values appear first.
3. Paste the following into a Gutenberg Shortcode block or a Divi Text module.

```text
[editor_faq topic="delivery" limit="4" heading="Delivery questions"]
```

Omit the topic to include all topics. The default limit is six and the maximum is twenty. An empty result adds no heading. Published entries with passwords are excluded even for logged-in visitors.

## Design and verification

The plugin queries by topic with WordPress APIs, escapes the heading and question, and filters answer HTML through the WordPress post allowlist. It skips registered nested shortcodes and leaves dynamic blocks unrendered. Each instance gets a unique heading ID.

GitHub Actions creates a disposable WordPress database and runs `wp eval-file` against fictional entries. The test writes sample posts and is restricted to the local test URL. Keep the test file outside the installed plugin. The checks cover publication status, password protection, topic filtering, ordering, limits and repeated instances. Divi layout and theme styling need a separate visual review.
