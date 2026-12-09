<?php
/**
 * Plugin Name: Fieldnote Courses
 * Description: Members' courses for the Fieldnote example. Lesson content, enrollment, and progress are served through protected REST routes and rely on JuanMa JWT Auth Pro to authenticate the request.
 * Version: 1.0.0
 * Author: Fieldnote example
 * Requires at least: 6.2
 * Requires PHP: 7.4
 * Requires Plugins: juanma-jwt-auth-pro
 * License: GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: fieldnote-courses
 *
 * @package Fieldnote
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'FIELDNOTE_VERSION', '1.0.0' );
define( 'FIELDNOTE_META_ENROLLED', 'fieldnote_enrolled_courses' );
define( 'FIELDNOTE_META_COMPLETE', 'fieldnote_completed_lessons' );
define( 'FIELDNOTE_META_LEVEL', 'fieldnote_level' );
define( 'FIELDNOTE_META_DURATION', 'fieldnote_duration' );

require_once __DIR__ . '/includes/helpers.php';
require_once __DIR__ . '/includes/class-fieldnote-rest.php';

/**
 * Student and instructor roles used by the example.
 *
 * Instructors and administrators receive manage_fieldnote. Students do not,
 * so creating a course returns 403 for them.
 */
function fieldnote_register_roles(): void {
	if ( ! get_role( 'student' ) ) {
		add_role(
			'student',
			__( 'Student', 'fieldnote-courses' ),
			array( 'read' => true )
		);
	}

	$instructor = get_role( 'instructor' );
	if ( ! $instructor ) {
		add_role(
			'instructor',
			__( 'Instructor', 'fieldnote-courses' ),
			array(
				'read'             => true,
				'manage_fieldnote' => true,
			)
		);
	} elseif ( ! $instructor->has_cap( 'manage_fieldnote' ) ) {
		$instructor->add_cap( 'manage_fieldnote' );
	}

	$admin = get_role( 'administrator' );
	if ( $admin && ! $admin->has_cap( 'manage_fieldnote' ) ) {
		$admin->add_cap( 'manage_fieldnote' );
	}
}

/**
 * Courses are visible to the catalog. Lessons are not public and are not
 * registered in the core REST API, so their bodies are only available from
 * the Fieldnote routes below.
 */
function fieldnote_register_post_types(): void {
	register_post_type(
		'fn_course',
		array(
			'labels'       => array(
				'name'          => __( 'Courses', 'fieldnote-courses' ),
				'singular_name' => __( 'Course', 'fieldnote-courses' ),
			),
			'public'       => true,
			'show_ui'      => true,
			'show_in_rest' => false,
			'has_archive'  => false,
			'rewrite'      => array( 'slug' => 'studio-courses' ),
			'menu_icon'    => 'dashicons-welcome-learn-more',
			'supports'     => array( 'title', 'editor', 'excerpt', 'author' ),
		)
	);

	register_post_type(
		'fn_lesson',
		array(
			'labels'              => array(
				'name'          => __( 'Lessons', 'fieldnote-courses' ),
				'singular_name' => __( 'Lesson', 'fieldnote-courses' ),
			),
			'public'              => false,
			'show_ui'             => true,
			'show_in_rest'        => false,
			'exclude_from_search' => true,
			'menu_icon'           => 'dashicons-media-text',
			'supports'            => array( 'title', 'editor', 'author', 'page-attributes' ),
		)
	);
}

/**
 * Register roles, post types, and routes.
 */
function fieldnote_bootstrap(): void {
	fieldnote_register_roles();
	fieldnote_register_post_types();
}
add_action( 'init', 'fieldnote_bootstrap' );

/**
 * REST routes.
 */
function fieldnote_register_rest(): void {
	( new Fieldnote_REST() )->register_routes();
}
add_action( 'rest_api_init', 'fieldnote_register_rest' );

/**
 * Activation: roles exist before the seed creates users.
 */
function fieldnote_activate(): void {
	fieldnote_register_roles();
	fieldnote_register_post_types();
	flush_rewrite_rules();
}
register_activation_hook( __FILE__, 'fieldnote_activate' );

/**
 * Deactivation leaves courses, progress, and roles in place.
 */
function fieldnote_deactivate(): void {
	flush_rewrite_rules();
}
register_deactivation_hook( __FILE__, 'fieldnote_deactivate' );
