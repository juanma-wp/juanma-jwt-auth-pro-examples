<?php
/**
 * Plugin Name: Fieldnote demo seed
 * Description: Seeds the local Fieldnote catalog once, including the JWT Auth Pro CORS allow-list. Safe to run more than once.
 *
 * @package Fieldnote
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Seed on the first request when WP-CLI is not available.
 *
 * wp-env's Playground runtime cannot run WP-CLI. Docker and Studio still use
 * bin/seed.php directly. The work is idempotent either way.
 */
function fieldnote_mu_seed(): void {
	// Keep registration open for this local demo even when the content seed already ran.
	update_option( 'users_can_register', '1' );
	if ( get_role( 'student' ) ) {
		update_option( 'default_role', 'student' );
	}

	if ( '1' === get_option( 'fieldnote_demo_seeded' ) ) {
		return;
	}
	if ( ! function_exists( 'fieldnote_register_roles' ) ) {
		return;
	}
	// add_option fails when the row already exists, so two overlapping boots do not insert the catalog twice.
	if ( ! add_option( 'fieldnote_demo_seeding', '1', '', false ) ) {
		return;
	}

	$seed = WP_PLUGIN_DIR . '/fieldnote-courses/bin/seed.php';
	if ( ! is_readable( $seed ) ) {
		return;
	}

	require_once $seed;

	$origin = 'http://localhost:5173';
	if ( defined( 'FIELDNOTE_ORIGIN' ) && is_string( FIELDNOTE_ORIGIN ) && FIELDNOTE_ORIGIN ) {
		$origin = FIELDNOTE_ORIGIN;
	}

	try {
		fieldnote_run_seed( $origin );
	} catch ( Throwable $error ) {
		delete_option( 'fieldnote_demo_seeding' );
		if ( defined( 'WP_DEBUG' ) && WP_DEBUG ) {
			// phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log
			error_log( 'Fieldnote seed failed: ' . $error->getMessage() );
		}
	}
}
add_action( 'init', 'fieldnote_mu_seed', 30 );
