<?php
/**
 * Plugin Name: Editor FAQ Cards
 * Description: Manage reusable FAQ entries and show them by topic with [editor_faq].
 * Version: 1.0.0
 * Requires PHP: 8.1
 * Requires at least: 6.4
 */

namespace PortfolioSamples\EditorFAQ;

defined( 'ABSPATH' ) || exit;

const POST_TYPE = 'efc_question';
const TOPIC = 'efc_topic';

function register_content(): void {
	register_post_type(
		POST_TYPE,
		array(
			'labels'       => array(
				'name'          => __( 'FAQ entries', 'editor-faq' ),
				'singular_name' => __( 'FAQ entry', 'editor-faq' ),
				'add_new_item'  => __( 'Add FAQ entry', 'editor-faq' ),
			),
			'public'       => false,
			'show_ui'      => true,
			'show_in_rest' => true,
			'menu_icon'    => 'dashicons-editor-help',
			'supports'     => array( 'title', 'editor', 'page-attributes', 'revisions' ),
			'rewrite'      => false,
		)
	);
	register_taxonomy(
		TOPIC,
		POST_TYPE,
		array(
			'label'             => __( 'FAQ topics', 'editor-faq' ),
			'public'            => false,
			'show_ui'           => true,
			'show_in_rest'      => true,
			'show_admin_column' => true,
			'hierarchical'      => true,
			'rewrite'           => false,
		)
	);
}

function render( $attributes = array() ): string {
	$options = shortcode_atts(
		array( 'topic' => '', 'limit' => '6', 'heading' => 'Frequently asked questions' ),
		$attributes,
		'editor_faq'
	);
	$args = array(
		'post_type'              => POST_TYPE,
		'post_status'            => 'publish',
		'has_password'           => false,
		'posts_per_page'         => max( 1, min( 20, (int) $options['limit'] ) ),
		'orderby'                => array( 'menu_order' => 'ASC', 'ID' => 'ASC' ),
		'no_found_rows'          => true,
		'update_post_meta_cache' => false,
		'update_post_term_cache' => false,
	);
	if ( '' !== trim( $options['topic'] ) ) {
		$slug = sanitize_title( $options['topic'] );
		if ( '' === $slug ) {
			return '';
		}
		$args['tax_query'] = array(
			array(
				'taxonomy'         => TOPIC,
				'field'            => 'slug',
				'terms'            => array( $slug ),
				'include_children' => false,
			),
		);
	}

	$cards = '';
	foreach ( get_posts( $args ) as $entry ) {
		// Render stored HTML only. Never run nested shortcodes or dynamic blocks.
		$question = trim( $entry->post_title );
		$answer   = trim( strip_shortcodes( $entry->post_content ) );
		if ( '' === $question || '' === trim( wp_strip_all_tags( $answer ) ) ) {
			continue;
		}
		$cards .= sprintf(
			'<details><summary>%s</summary>%s</details>',
			esc_html( $question ),
			wp_kses_post( wpautop( $answer ) )
		);
	}
	if ( '' === $cards ) {
		return '';
	}
	$id = wp_unique_id( 'efc-title-' );
	return sprintf(
		'<section class="editor-faq" aria-labelledby="%1$s"><h2 id="%1$s">%2$s</h2>%3$s</section>',
		esc_attr( $id ),
		esc_html( trim( $options['heading'] ) ?: __( 'Frequently asked questions', 'editor-faq' ) ),
		$cards
	);
}

add_action( 'init', __NAMESPACE__ . '\\register_content' );
add_shortcode( 'editor_faq', __NAMESPACE__ . '\\render' );
