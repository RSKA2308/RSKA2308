<?php
// Run only through WP-CLI against a disposable test site.
if ( ! defined( 'WP_CLI' ) || ! WP_CLI ) {
	exit( 1 );
}

if ( 'faq_test' !== DB_NAME || 'faq.example.test' !== wp_parse_url( home_url(), PHP_URL_HOST ) ) {
	WP_CLI::error( 'Expected the disposable faq_test database and faq.example.test host.' );
}
WP_CLI::log( 'Disposable site confirmed.' );

function efc_check( bool $ok, string $reason ): void {
	if ( ! $ok ) {
		WP_CLI::error( $reason );
	}
}

function efc_fixture( string $title, int $order, string $topic, array $extra = array() ): void {
	$id = wp_insert_post(
		$extra + array(
			'post_type'    => 'efc_question',
			'post_status'  => 'publish',
			'post_title'   => $title,
			'post_content' => '<strong>Example answer</strong> [editor_faq]',
			'menu_order'   => $order,
		),
		true
	);
	efc_check( ! is_wp_error( $id ), 'Unable to insert fixture' );
	efc_check( ! is_wp_error( wp_set_object_terms( $id, $topic, 'efc_topic' ) ), 'Topic assignment' );
}

efc_fixture( 'Shipping time', 2, 'delivery' );
efc_fixture( 'Tracking', 1, 'delivery' );
efc_fixture( 'Returns', 3, 'returns' );
efc_fixture( 'Draft', 0, 'delivery', array( 'post_status' => 'draft' ) );
efc_fixture( 'Locked', 0, 'delivery', array( 'post_password' => wp_generate_password() ) );

$html = do_shortcode( '[editor_faq topic="delivery" heading="Orders & help"]' );
efc_check( 2 === substr_count( $html, '<details>' ), 'Expected two accessible entries' );
efc_check( ! preg_match( '/Locked|Draft|Returns|editor_faq/', $html ), 'Visibility or recursion' );
efc_check( str_contains( $html, 'Orders &amp; help' ), 'Escaped heading' );
efc_check( str_contains( $html, '<strong>Example answer</strong>' ), 'Safe formatting' );
efc_check( '' === do_shortcode( '[editor_faq topic="unknown"]' ), 'No empty wrapper' );
$first = do_shortcode( '[editor_faq limit="1"]' );
efc_check( 1 === substr_count( $first, '<details>' ) && str_contains( $first, 'Tracking' ), 'Ordering and limit' );
efc_check( $first !== do_shortcode( '[editor_faq limit="1"]' ), 'Unique section IDs' );
WP_CLI::success( 'FAQ integration checks passed' );
