<?php
/**
 * Enrollment and progress helpers.
 *
 * Progress lives in user meta, keyed by the authenticated user. Callers must
 * pass that user's ID. These functions do not look at the current request.
 *
 * @package Fieldnote
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Normalize a user-meta list of IDs.
 *
 * @param mixed $value Raw meta value.
 * @return int[]
 */
function fieldnote_id_list( $value ): array {
	if ( ! is_array( $value ) ) {
		return array();
	}
	$ids = array();
	foreach ( $value as $item ) {
		$id = (int) $item;
		if ( $id > 0 ) {
			$ids[] = $id;
		}
	}
	return array_values( array_unique( $ids ) );
}

/**
 * IDs stored for one user and one meta key.
 *
 * @param int    $user_id User ID.
 * @param string $key     Meta key.
 * @return int[]
 */
function fieldnote_user_ids( int $user_id, string $key ): array {
	if ( $user_id <= 0 ) {
		return array();
	}
	return fieldnote_id_list( get_user_meta( $user_id, $key, true ) );
}

/**
 * Replace a user's ID list.
 *
 * @param int    $user_id User ID.
 * @param string $key     Meta key.
 * @param int[]  $ids     IDs to store.
 */
function fieldnote_set_user_ids( int $user_id, string $key, array $ids ): void {
	update_user_meta( $user_id, $key, fieldnote_id_list( $ids ) );
}

/**
 * Whether the user is enrolled in the course.
 */
function fieldnote_is_enrolled( int $user_id, int $course_id ): bool {
	return in_array( $course_id, fieldnote_user_ids( $user_id, FIELDNOTE_META_ENROLLED ), true );
}

/**
 * Whether the current request may create courses and lessons.
 */
function fieldnote_can_manage(): bool {
	return current_user_can( 'manage_fieldnote' );
}

/**
 * Whether this user may read a lesson body.
 *
 * Instructors and administrators can preview. Students must be enrolled.
 */
function fieldnote_can_read_course( int $user_id, int $course_id ): bool {
	if ( $user_id <= 0 || $course_id <= 0 ) {
		return false;
	}
	if ( fieldnote_can_manage() && get_current_user_id() === $user_id ) {
		return true;
	}
	return fieldnote_is_enrolled( $user_id, $course_id );
}

/**
 * Render stored post content the same way WordPress would on the front.
 */
function fieldnote_render_content( string $content ): string {
	return apply_filters( 'the_content', $content );
}

/**
 * Published lessons for a course, in teaching order.
 *
 * @return WP_Post[]
 */
function fieldnote_lessons_for( int $course_id ): array {
	$posts = get_posts(
		array(
			'post_type'      => 'fn_lesson',
			'post_parent'    => $course_id,
			'post_status'    => 'publish',
			'posts_per_page' => 100,
			'orderby'        => array(
				'menu_order' => 'ASC',
				'ID'         => 'ASC',
			),
			'no_found_rows'  => true,
		)
	);
	return is_array( $posts ) ? $posts : array();
}

/**
 * A published course, or null.
 */
function fieldnote_get_course( int $course_id ): ?WP_Post {
	$post = get_post( $course_id );
	if ( ! $post instanceof WP_Post ) {
		return null;
	}
	if ( 'fn_course' !== $post->post_type || 'publish' !== $post->post_status ) {
		return null;
	}
	return $post;
}

/**
 * A published lesson, or null.
 */
function fieldnote_get_lesson( int $lesson_id ): ?WP_Post {
	$post = get_post( $lesson_id );
	if ( ! $post instanceof WP_Post ) {
		return null;
	}
	if ( 'fn_lesson' !== $post->post_type || 'publish' !== $post->post_status ) {
		return null;
	}
	return $post;
}
