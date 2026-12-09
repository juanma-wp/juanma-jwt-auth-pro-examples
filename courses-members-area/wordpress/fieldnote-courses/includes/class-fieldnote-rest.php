<?php
/**
 * Fieldnote REST routes.
 *
 * Authentication is whatever WordPress already accepted for the request.
 * With JuanMa JWT Auth Pro that is the Bearer access token. These callbacks
 * only check is_user_logged_in() and current_user_can().
 *
 * @package Fieldnote
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Courses, lessons, progress, and profile.
 */
class Fieldnote_REST {

	const NAMESPACE = 'fieldnote/v1';

	/**
	 * Register routes.
	 */
	public function register_routes(): void {
		register_rest_route(
			self::NAMESPACE,
			'/courses',
			array(
				array(
					'methods'             => WP_REST_Server::READABLE,
					'callback'            => array( $this, 'list_courses' ),
					'permission_callback' => '__return_true',
				),
				array(
					'methods'             => WP_REST_Server::CREATABLE,
					'callback'            => array( $this, 'create_course' ),
					'permission_callback' => array( $this, 'require_manager' ),
					'args'                => array(
						'title'          => $this->title_arg( true ),
						'summary'        => $this->text_arg( false ),
						'level'          => $this->title_arg( false ),
						'lesson_title'   => $this->title_arg( true ),
						'lesson_content' => $this->html_arg( false ),
						'lesson_duration' => $this->title_arg( false ),
					),
				),
			)
		);

		register_rest_route(
			self::NAMESPACE,
			'/courses/(?P<id>\d+)',
			array(
				'methods'             => WP_REST_Server::READABLE,
				'callback'            => array( $this, 'get_course' ),
				'permission_callback' => '__return_true',
				'args'                => array(
					'id' => array(
						'validate_callback' => static function ( $value ) {
							return (int) $value > 0;
						},
					),
				),
			)
		);

		register_rest_route(
			self::NAMESPACE,
			'/courses/(?P<id>\d+)/enroll',
			array(
				'methods'             => WP_REST_Server::CREATABLE,
				'callback'            => array( $this, 'enroll' ),
				'permission_callback' => array( $this, 'require_login' ),
			)
		);

		register_rest_route(
			self::NAMESPACE,
			'/courses/(?P<id>\d+)/lessons',
			array(
				'methods'             => WP_REST_Server::CREATABLE,
				'callback'            => array( $this, 'create_lesson' ),
				'permission_callback' => array( $this, 'require_manager' ),
				'args'                => array(
					'title'    => $this->title_arg( true ),
					'content'  => $this->html_arg( true ),
					'duration' => $this->title_arg( false ),
				),
			)
		);

		register_rest_route(
			self::NAMESPACE,
			'/lessons/(?P<id>\d+)',
			array(
				'methods'             => WP_REST_Server::READABLE,
				'callback'            => array( $this, 'get_lesson' ),
				'permission_callback' => array( $this, 'require_login' ),
			)
		);

		register_rest_route(
			self::NAMESPACE,
			'/lessons/(?P<id>\d+)/complete',
			array(
				array(
					'methods'             => WP_REST_Server::CREATABLE,
					'callback'            => array( $this, 'complete_lesson' ),
					'permission_callback' => array( $this, 'require_login' ),
				),
				array(
					'methods'             => WP_REST_Server::DELETABLE,
					'callback'            => array( $this, 'uncomplete_lesson' ),
					'permission_callback' => array( $this, 'require_login' ),
				),
			)
		);

		register_rest_route(
			self::NAMESPACE,
			'/me',
			array(
				array(
					'methods'             => WP_REST_Server::READABLE,
					'callback'            => array( $this, 'get_me' ),
					'permission_callback' => array( $this, 'require_login' ),
				),
				array(
					'methods'             => 'PATCH',
					'callback'            => array( $this, 'update_me' ),
					'permission_callback' => array( $this, 'require_login' ),
					'args'                => array(
						'display_name' => $this->title_arg( false ),
						'description'  => $this->text_arg( false ),
					),
				),
			)
		);

		register_rest_route(
			self::NAMESPACE,
			'/studio',
			array(
				'methods'             => WP_REST_Server::READABLE,
				'callback'            => array( $this, 'get_studio' ),
				'permission_callback' => array( $this, 'require_manager' ),
			)
		);
	}

	/**
	 * Signed-in students and instructors.
	 *
	 * @return true|WP_Error
	 */
	public function require_login() {
		if ( ! is_user_logged_in() ) {
			return new WP_Error(
				'fieldnote_auth_required',
				__( 'Sign in to continue.', 'fieldnote-courses' ),
				array( 'status' => 401 )
			);
		}
		return true;
	}

	/**
	 * Instructors and administrators. Students receive 403.
	 *
	 * @return true|WP_Error
	 */
	public function require_manager() {
		$login = $this->require_login();
		if ( is_wp_error( $login ) ) {
			return $login;
		}
		if ( ! fieldnote_can_manage() ) {
			return new WP_Error(
				'fieldnote_forbidden',
				__( 'Only instructors can change the catalog.', 'fieldnote-courses' ),
				array( 'status' => 403 )
			);
		}
		return true;
	}

	/**
	 * Public catalog. Progress is included only for the authenticated user.
	 *
	 * @return WP_REST_Response
	 */
	public function list_courses() {
		$posts = get_posts(
			array(
				'post_type'      => 'fn_course',
				'post_status'    => 'publish',
				'posts_per_page' => 50,
				'orderby'        => array(
					'date' => 'ASC',
					'ID'   => 'ASC',
				),
				'no_found_rows'  => true,
			)
		);
		$user_id = get_current_user_id();
		$items   = array();
		foreach ( $posts as $post ) {
			if ( $post instanceof WP_Post ) {
				$items[] = $this->course_summary( $post, $user_id );
			}
		}
		return rest_ensure_response( $items );
	}

	/**
	 * Course outline. Lesson bodies are not included.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public function get_course( WP_REST_Request $request ) {
		$course = fieldnote_get_course( (int) $request['id'] );
		if ( ! $course ) {
			return new WP_Error(
				'fieldnote_not_found',
				__( 'That course is not in the catalog.', 'fieldnote-courses' ),
				array( 'status' => 404 )
			);
		}
		$user_id  = get_current_user_id();
		$summary  = $this->course_summary( $course, $user_id );
		$lessons  = array();
		$complete = fieldnote_user_ids( $user_id, FIELDNOTE_META_COMPLETE );
		foreach ( fieldnote_lessons_for( (int) $course->ID ) as $lesson ) {
			$lessons[] = $this->lesson_outline( $lesson, $complete );
		}
		$summary['description'] = fieldnote_render_content( $course->post_content );
		$summary['lessons']     = $lessons;
		$summary['can_read']    = fieldnote_can_read_course( $user_id, (int) $course->ID );
		return rest_ensure_response( $summary );
	}

	/**
	 * Lesson body. Enrolled students, instructors, and administrators only.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public function get_lesson( WP_REST_Request $request ) {
		$lesson = fieldnote_get_lesson( (int) $request['id'] );
		if ( ! $lesson ) {
			return new WP_Error(
				'fieldnote_not_found',
				__( 'That lesson does not exist.', 'fieldnote-courses' ),
				array( 'status' => 404 )
			);
		}
		$course_id = (int) $lesson->post_parent;
		$user_id   = get_current_user_id();
		if ( ! fieldnote_can_read_course( $user_id, $course_id ) ) {
			return new WP_Error(
				'fieldnote_not_enrolled',
				__( 'Enroll in this course to read the lesson.', 'fieldnote-courses' ),
				array( 'status' => 403 )
			);
		}
		return rest_ensure_response( $this->lesson_detail( $lesson, $user_id ) );
	}

	/**
	 * Enroll the current user.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public function enroll( WP_REST_Request $request ) {
		$course = fieldnote_get_course( (int) $request['id'] );
		if ( ! $course ) {
			return new WP_Error(
				'fieldnote_not_found',
				__( 'That course is not in the catalog.', 'fieldnote-courses' ),
				array( 'status' => 404 )
			);
		}
		$user_id = get_current_user_id();
		$ids     = fieldnote_user_ids( $user_id, FIELDNOTE_META_ENROLLED );
		$ids[]   = (int) $course->ID;
		fieldnote_set_user_ids( $user_id, FIELDNOTE_META_ENROLLED, $ids );
		$course_response = $this->get_course( $request );
		if ( is_wp_error( $course_response ) ) {
			return $course_response;
		}
		return rest_ensure_response( $course_response->get_data() );
	}

	/**
	 * Mark a lesson complete for the current user.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public function complete_lesson( WP_REST_Request $request ) {
		return $this->set_completion( $request, true );
	}

	/**
	 * Clear completion for the current user.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public function uncomplete_lesson( WP_REST_Request $request ) {
		return $this->set_completion( $request, false );
	}

	/**
	 * Create a course and its first lesson.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public function create_course( WP_REST_Request $request ) {
		$title = (string) $request->get_param( 'title' );
		if ( '' === $title ) {
			return new WP_Error(
				'fieldnote_invalid',
				__( 'Give the course a title.', 'fieldnote-courses' ),
				array( 'status' => 400 )
			);
		}
		$lesson_title = (string) $request->get_param( 'lesson_title' );
		if ( '' === $lesson_title ) {
			return new WP_Error(
				'fieldnote_invalid',
				__( 'Add a title for the first lesson.', 'fieldnote-courses' ),
				array( 'status' => 400 )
			);
		}

		$course_id = wp_insert_post(
			array(
				'post_type'    => 'fn_course',
				'post_status'  => 'publish',
				'post_title'   => $title,
				'post_excerpt' => (string) $request->get_param( 'summary' ),
				'post_content' => (string) $request->get_param( 'summary' ),
				'post_author'  => get_current_user_id(),
			),
			true
		);
		if ( is_wp_error( $course_id ) ) {
			return $course_id;
		}
		$level = (string) $request->get_param( 'level' );
		update_post_meta( (int) $course_id, FIELDNOTE_META_LEVEL, '' !== $level ? $level : 'Studio' );

		$lesson = $this->insert_lesson(
			(int) $course_id,
			$lesson_title,
			(string) $request->get_param( 'lesson_content' ),
			(string) $request->get_param( 'lesson_duration' )
		);
		if ( is_wp_error( $lesson ) ) {
			return $lesson;
		}

		$user_id = get_current_user_id();
		$ids     = fieldnote_user_ids( $user_id, FIELDNOTE_META_ENROLLED );
		$ids[]   = (int) $course_id;
		fieldnote_set_user_ids( $user_id, FIELDNOTE_META_ENROLLED, $ids );

		$request->set_param( 'id', (int) $course_id );
		$course_response = $this->get_course( $request );
		if ( is_wp_error( $course_response ) ) {
			return $course_response;
		}
		$response = rest_ensure_response( $course_response->get_data() );
		$response->set_status( 201 );
		return $response;
	}

	/**
	 * Add a lesson to an existing course.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public function create_lesson( WP_REST_Request $request ) {
		$course = fieldnote_get_course( (int) $request['id'] );
		if ( ! $course ) {
			return new WP_Error(
				'fieldnote_not_found',
				__( 'That course is not in the catalog.', 'fieldnote-courses' ),
				array( 'status' => 404 )
			);
		}
		$title = (string) $request->get_param( 'title' );
		if ( '' === $title ) {
			return new WP_Error(
				'fieldnote_invalid',
				__( 'Give the lesson a title.', 'fieldnote-courses' ),
				array( 'status' => 400 )
			);
		}
		$lesson_id = $this->insert_lesson(
			(int) $course->ID,
			$title,
			(string) $request->get_param( 'content' ),
			(string) $request->get_param( 'duration' )
		);
		if ( is_wp_error( $lesson_id ) ) {
			return $lesson_id;
		}
		$lesson = fieldnote_get_lesson( (int) $lesson_id );
		if ( ! $lesson ) {
			return new WP_Error(
				'fieldnote_invalid',
				__( 'The lesson could not be saved.', 'fieldnote-courses' ),
				array( 'status' => 500 )
			);
		}
		$response = rest_ensure_response( $this->lesson_detail( $lesson, get_current_user_id() ) );
		$response->set_status( 201 );
		return $response;
	}

	/**
	 * Profile for the authenticated user.
	 *
	 * @return WP_REST_Response
	 */
	public function get_me() {
		return rest_ensure_response( $this->me_payload( wp_get_current_user() ) );
	}

	/**
	 * Update the display name and bio.
	 *
	 * @param WP_REST_Request $request Request.
	 * @return WP_REST_Response|WP_Error
	 */
	public function update_me( WP_REST_Request $request ) {
		$user_id = get_current_user_id();
		$update  = array( 'ID' => $user_id );
		$name    = $request->get_param( 'display_name' );
		if ( is_string( $name ) && '' !== $name ) {
			$update['display_name'] = $name;
		}
		$result = wp_update_user( $update );
		if ( is_wp_error( $result ) ) {
			return $result;
		}
		if ( null !== $request->get_param( 'description' ) ) {
			update_user_meta( $user_id, 'description', (string) $request->get_param( 'description' ) );
		}
		return rest_ensure_response( $this->me_payload( get_userdata( $user_id ) ) );
	}

	/**
	 * Confirms the caller may open the studio. The 403 for students is the
	 * permission callback, so this body only runs for instructors.
	 *
	 * @return WP_REST_Response
	 */
	public function get_studio() {
		return rest_ensure_response(
			array(
				'ok'      => true,
				'message' => __( 'You can add courses and lessons.', 'fieldnote-courses' ),
			)
		);
	}

	/**
	 * @param WP_REST_Request $request Request.
	 * @param bool            $complete Whether the lesson should be marked done.
	 * @return WP_REST_Response|WP_Error
	 */
	private function set_completion( WP_REST_Request $request, bool $complete ) {
		$lesson = fieldnote_get_lesson( (int) $request['id'] );
		if ( ! $lesson ) {
			return new WP_Error(
				'fieldnote_not_found',
				__( 'That lesson does not exist.', 'fieldnote-courses' ),
				array( 'status' => 404 )
			);
		}
		$user_id   = get_current_user_id();
		$course_id = (int) $lesson->post_parent;
		if ( ! fieldnote_can_read_course( $user_id, $course_id ) ) {
			return new WP_Error(
				'fieldnote_not_enrolled',
				__( 'Enroll in this course before marking progress.', 'fieldnote-courses' ),
				array( 'status' => 403 )
			);
		}
		$ids = fieldnote_user_ids( $user_id, FIELDNOTE_META_COMPLETE );
		$lesson_id = (int) $lesson->ID;
		if ( $complete ) {
			$ids[] = $lesson_id;
		} else {
			$ids = array_values(
				array_filter(
					$ids,
					static function ( $id ) use ( $lesson_id ) {
						return (int) $id !== $lesson_id;
					}
				)
			);
		}
		fieldnote_set_user_ids( $user_id, FIELDNOTE_META_COMPLETE, $ids );
		return rest_ensure_response( $this->lesson_detail( $lesson, $user_id ) );
	}

	/**
	 * @return int|WP_Error
	 */
	private function insert_lesson( int $course_id, string $title, string $content, string $duration ) {
		$existing = fieldnote_lessons_for( $course_id );
		$order    = count( $existing ) + 1;
		$lesson_id = wp_insert_post(
			array(
				'post_type'    => 'fn_lesson',
				'post_status'  => 'publish',
				'post_title'   => $title,
				'post_content' => $content,
				'post_parent'  => $course_id,
				'menu_order'   => $order,
				'post_author'  => get_current_user_id(),
			),
			true
		);
		if ( is_wp_error( $lesson_id ) ) {
			return $lesson_id;
		}
		$label = '' !== $duration ? $duration : '8 min';
		update_post_meta( (int) $lesson_id, FIELDNOTE_META_DURATION, $label );
		return (int) $lesson_id;
	}

	/**
	 * @return array<string, mixed>
	 */
	private function course_summary( WP_Post $post, int $user_id ): array {
		$lessons   = fieldnote_lessons_for( (int) $post->ID );
		$complete  = fieldnote_user_ids( $user_id, FIELDNOTE_META_COMPLETE );
		$done      = 0;
		foreach ( $lessons as $lesson ) {
			if ( in_array( (int) $lesson->ID, $complete, true ) ) {
				++$done;
			}
		}
		$count = count( $lessons );
		return array(
			'id'              => (int) $post->ID,
			'slug'            => $post->post_name,
			'title'           => get_the_title( $post ),
			'summary'         => $post->post_excerpt,
			'level'           => (string) get_post_meta( $post->ID, FIELDNOTE_META_LEVEL, true ),
			'lesson_count'    => $count,
			'enrolled'        => $user_id > 0 && fieldnote_is_enrolled( $user_id, (int) $post->ID ),
			'completed_count' => $user_id > 0 ? $done : 0,
			'progress'        => $count > 0 && $user_id > 0 ? round( $done / $count, 4 ) : 0,
		);
	}

	/**
	 * @param int[] $complete Completed lesson IDs for the current user.
	 * @return array<string, mixed>
	 */
	private function lesson_outline( WP_Post $lesson, array $complete ): array {
		return array(
			'id'        => (int) $lesson->ID,
			'title'     => get_the_title( $lesson ),
			'duration'  => (string) get_post_meta( $lesson->ID, FIELDNOTE_META_DURATION, true ),
			'order'     => (int) $lesson->menu_order,
			'completed' => in_array( (int) $lesson->ID, $complete, true ),
		);
	}

	/**
	 * @return array<string, mixed>
	 */
	private function lesson_detail( WP_Post $lesson, int $user_id ): array {
		$siblings = fieldnote_lessons_for( (int) $lesson->post_parent );
		$index    = 0;
		foreach ( $siblings as $i => $sibling ) {
			if ( (int) $sibling->ID === (int) $lesson->ID ) {
				$index = $i;
				break;
			}
		}
		$previous = $index > 0 ? (int) $siblings[ $index - 1 ]->ID : null;
		$next     = isset( $siblings[ $index + 1 ] ) ? (int) $siblings[ $index + 1 ]->ID : null;
		$complete = fieldnote_user_ids( $user_id, FIELDNOTE_META_COMPLETE );
		return array(
			'id'           => (int) $lesson->ID,
			'course_id'    => (int) $lesson->post_parent,
			'course_title' => get_the_title( (int) $lesson->post_parent ),
			'title'        => get_the_title( $lesson ),
			'duration'     => (string) get_post_meta( $lesson->ID, FIELDNOTE_META_DURATION, true ),
			'order'        => (int) $lesson->menu_order,
			'content'      => fieldnote_render_content( $lesson->post_content ),
			'completed'    => in_array( (int) $lesson->ID, $complete, true ),
			'previous_id'  => $previous,
			'next_id'      => $next,
		);
	}

	/**
	 * @param WP_User|false $user User.
	 * @return array<string, mixed>
	 */
	private function me_payload( $user ): array {
		if ( ! $user instanceof WP_User ) {
			$user = wp_get_current_user();
		}
		$user_id = (int) $user->ID;
		return array(
			'id'              => $user_id,
			'username'        => $user->user_login,
			'email'           => $user->user_email,
			'display_name'    => $user->display_name,
			'description'     => (string) get_user_meta( $user_id, 'description', true ),
			'roles'           => array_values( $user->roles ),
			'can_manage'      => user_can( $user, 'manage_fieldnote' ),
			'enrolled_count'  => count( fieldnote_user_ids( $user_id, FIELDNOTE_META_ENROLLED ) ),
			'completed_count' => count( fieldnote_user_ids( $user_id, FIELDNOTE_META_COMPLETE ) ),
		);
	}

	/**
	 * @return array<string, mixed>
	 */
	private function title_arg( bool $required ): array {
		return array(
			'required'          => $required,
			'type'              => 'string',
			'sanitize_callback' => static function ( $value ) {
				$text = sanitize_text_field( (string) $value );
				if ( strlen( $text ) > 180 ) {
					$text = substr( $text, 0, 180 );
				}
				return $text;
			},
		);
	}

	/**
	 * @return array<string, mixed>
	 */
	private function text_arg( bool $required ): array {
		return array(
			'required'          => $required,
			'type'              => 'string',
			'sanitize_callback' => static function ( $value ) {
				return sanitize_textarea_field( (string) $value );
			},
		);
	}

	/**
	 * @return array<string, mixed>
	 */
	private function html_arg( bool $required ): array {
		return array(
			'required'          => $required,
			'type'              => 'string',
			'sanitize_callback' => static function ( $value ) {
				return wp_kses_post( (string) $value );
			},
		);
	}
}
