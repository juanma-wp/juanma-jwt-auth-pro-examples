<?php
/**
 * Plugin Name: Fieldnote dev mail log
 * Description: Local development only. Copies outgoing mail into wp-content/mu-plugins/mail-log so registration, password-reset, and Email OTP messages can be read without SMTP. Does nothing when WP_ENVIRONMENT_TYPE is production or staging.
 *
 * @package Fieldnote
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Capture wp_mail before PHPMailer tries to deliver it.
 *
 * WordPress has no SMTP setting. Playground's PHP and wp-env's container cannot
 * reach a Mailpit process on the host at localhost:1025, so the message is
 * written into this mounted directory instead.
 *
 * @param array<string, mixed> $args wp_mail arguments.
 * @return array<string, mixed>
 */
function fieldnote_dev_mail_capture( array $args ): array {
	$environment = function_exists( 'wp_get_environment_type' ) ? wp_get_environment_type() : 'production';
	if ( ! in_array( $environment, array( 'local', 'development' ), true ) ) {
		return $args;
	}

	$dir = __DIR__ . '/mail-log';
	if ( ! is_dir( $dir ) ) {
		wp_mkdir_p( $dir );
	}
	if ( ! is_dir( $dir ) || ! is_writable( $dir ) ) {
		return $args;
	}

	$subject = isset( $args['subject'] ) ? (string) $args['subject'] : 'message';
	$slug    = strtolower( (string) preg_replace( '/[^a-z0-9]+/i', '-', $subject ) );
	$slug    = trim( $slug, '-' );
	if ( '' === $slug ) {
		$slug = 'message';
	}
	$file = $dir . '/' . gmdate( 'Ymd-His' ) . '-' . substr( $slug, 0, 60 ) . '.eml';

	$to = $args['to'] ?? '';
	if ( is_array( $to ) ) {
		$to = implode( ', ', $to );
	}

	$body  = 'To: ' . $to . "\n";
	$body .= 'Subject: ' . $subject . "\n\n";
	$body .= isset( $args['message'] ) ? (string) $args['message'] : '';
	file_put_contents( $file, $body );

	return $args;
}
add_filter( 'wp_mail', 'fieldnote_dev_mail_capture', 1 );

/**
 * Treat the message as sent after it has been written to disk.
 *
 * Otherwise wp_mail() fails in this environment (there is no mail server),
 * retrieve_password() returns an error, and the lost-password form never redirects.
 *
 * @param mixed                $short_circuit Null to send normally, true when handled.
 * @param array<string, mixed> $atts          Mail arguments.
 * @return mixed
 */
function fieldnote_dev_mail_short_circuit( $short_circuit, array $atts ) {
	unset( $atts );
	$environment = function_exists( 'wp_get_environment_type' ) ? wp_get_environment_type() : 'production';
	if ( ! in_array( $environment, array( 'local', 'development' ), true ) ) {
		return $short_circuit;
	}
	return true;
}
add_filter( 'pre_wp_mail', 'fieldnote_dev_mail_short_circuit', 10, 2 );
