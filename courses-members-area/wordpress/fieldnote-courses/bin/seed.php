<?php
/**
 * Seed local demo users, courses, and the CORS allow-list.
 *
 * Run with WP-CLI from the example folder:
 *   wp eval-file wp-content/plugins/fieldnote-courses/bin/seed.php http://localhost:5173
 *
 * Passwords below are local demo credentials. Do not reuse them on a public site.
 *
 * @package Fieldnote
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Stop the seed. WP-CLI exits; a web request can catch the exception and retry.
 *
 * @param string $message Failure message.
 */
function fieldnote_seed_fail( string $message ): void {
	if ( class_exists( 'WP_CLI' ) ) {
		WP_CLI::error( $message );
	}
	throw new RuntimeException( $message );
}

/**
 * Local demo accounts. The seed sets these passwords only when it creates the user.
 * Running it again does not reset passwords or lesson progress.
 */
const FIELDNOTE_DEMO_ACCOUNTS = array(
	array(
		'login'        => 'maya',
		'email'        => 'maya@fieldnote.local',
		'display_name' => 'Maya Chen',
		'role'         => 'student',
		'password'     => 'studio-maya-demo',
		'description'  => 'Prints small editions and is working through the letterpress course.',
	),
	array(
		'login'        => 'elena',
		'email'        => 'elena@fieldnote.local',
		'display_name' => 'Elena Voss',
		'role'         => 'instructor',
		'password'     => 'studio-elena-demo',
		'description'  => 'Teaches letterpress, dye, and the unglamorous math of a workshop day.',
	),
);

/**
 * WP-CLI exposes extra eval-file arguments as $args in this file's scope.
 *
 * @param mixed $cli_args Arguments passed after the file path.
 */
function fieldnote_seed_origin( $cli_args ): string {
	if ( is_array( $cli_args ) ) {
		foreach ( $cli_args as $arg ) {
			if ( is_string( $arg ) && preg_match( '#^https?://[A-Za-z0-9._:-]+$#', $arg ) ) {
				return $arg;
			}
		}
	}
	return 'http://localhost:5173';
}

/**
 * cors_allowed_origins is a string of origins, one per line.
 * JuanMa JWT Auth Pro 1.3.0 reads it from jwt_auth_pro_general_settings.
 */
function fieldnote_seed_cors( string $origin ): void {
	$settings = get_option( 'jwt_auth_pro_general_settings', array() );
	if ( ! is_array( $settings ) ) {
		$settings = array();
	}
	$settings['cors_allowed_origins'] = $origin;
	update_option( 'jwt_auth_pro_general_settings', $settings );
}

/**
 * @param array<string, string> $account Account definition.
 */
function fieldnote_seed_user( array $account ): int {
	$existing = get_user_by( 'login', $account['login'] );
	if ( $existing instanceof WP_User ) {
		if ( ! in_array( $account['role'], $existing->roles, true ) ) {
			$existing->set_role( $account['role'] );
		}
		return (int) $existing->ID;
	}
	$user_id = wp_insert_user(
		array(
			'user_login'   => $account['login'],
			'user_pass'    => $account['password'],
			'user_email'   => $account['email'],
			'display_name' => $account['display_name'],
			'description'  => $account['description'],
			'role'         => $account['role'],
		)
	);
		if ( is_wp_error( $user_id ) ) {
			fieldnote_seed_fail( $user_id->get_error_message() );
		}
	return (int) $user_id;
}

/**
 * @param array<string, mixed> $course Course definition.
 */
function fieldnote_seed_course( array $course, int $author_id ): int {
	$found = get_page_by_path( $course['slug'], OBJECT, 'fn_course' );
	if ( $found instanceof WP_Post ) {
		$course_id = (int) $found->ID;
	} else {
		$course_id = wp_insert_post(
			array(
				'post_type'    => 'fn_course',
				'post_status'  => 'publish',
				'post_title'   => $course['title'],
				'post_name'    => $course['slug'],
				'post_excerpt' => $course['summary'],
				'post_content' => $course['description'],
				'post_author'  => $author_id,
			),
			true
		);
		if ( is_wp_error( $course_id ) ) {
			fieldnote_seed_fail( $course_id->get_error_message() );
		}
		update_post_meta( (int) $course_id, FIELDNOTE_META_LEVEL, $course['level'] );
	}

	$existing_lessons = fieldnote_lessons_for( (int) $course_id );
	if ( array() !== $existing_lessons ) {
		return (int) $course_id;
	}

	foreach ( $course['lessons'] as $index => $lesson ) {
		$lesson_id = wp_insert_post(
			array(
				'post_type'    => 'fn_lesson',
				'post_status'  => 'publish',
				'post_title'   => $lesson['title'],
				'post_name'    => $course['slug'] . '-' . ( $index + 1 ),
				'post_content' => $lesson['content'],
				'post_parent'  => (int) $course_id,
				'menu_order'   => $index + 1,
				'post_author'  => $author_id,
			),
			true
		);
		if ( is_wp_error( $lesson_id ) ) {
			fieldnote_seed_fail( $lesson_id->get_error_message() );
		}
		update_post_meta( (int) $lesson_id, FIELDNOTE_META_DURATION, $lesson['duration'] );
	}
	return (int) $course_id;
}

function fieldnote_run_seed( string $origin ): void {
	if ( ! function_exists( 'fieldnote_register_roles' ) ) {
		fieldnote_seed_fail( 'Fieldnote Courses is not loaded. Activate the plugin, then run the seed again.' );
	}

	fieldnote_register_roles();
	fieldnote_register_post_types();

	fieldnote_seed_cors( $origin );

update_option( 'blogname', 'Fieldnote' );
update_option( 'blogdescription', 'Members courses for people who make things.' );
update_option( 'permalink_structure', '/%postname%/' );
update_option( 'users_can_register', '1' );
update_option( 'default_role', 'student' );
flush_rewrite_rules( false );

$ids = array();
foreach ( FIELDNOTE_DEMO_ACCOUNTS as $account ) {
	$ids[ $account['login'] ] = fieldnote_seed_user( $account );
}

$elena = $ids['elena'];
$maya  = $ids['maya'];

$courses = array(
	array(
		'slug'        => 'letterpress-for-small-studios',
		'title'       => 'Letterpress for small studios',
		'level'       => 'Foundations',
		'summary'     => 'Lock up a short form, pull a clean impression, and finish a run without wasting the good paper.',
		'description' => '<p>A three-evening course for people who already have access to a press and want the sequence, not a history lecture. You will set type, adjust packing, and print a short run you can actually use.</p>',
		'lessons'     => array(
			array(
				'title'    => 'Setting type and locking the form',
				'duration' => '18 min',
				'content'  => <<<'HTML'
<p>Start with the chase on a flat surface and the furniture within reach. Compose the line in the stick, then transfer it to the galley before you try to be clever about spacing. A line that looks even in the stick often opens up once it is on the stone.</p>
<p>Plane the form from the center out. If the planer hops, something is proud: a lead standing on edge, a quad turned, a nick you did not notice. Lock up only when a light pass of the planer is quiet. Overtightening bows the chase and the impression goes hollow in the middle.</p>
<p>Before ink, pull a proof on newsprint. Read it backwards in a mirror or flip the sheet. Correct the typos now. They cost nothing on newsprint and a whole sheet once you are on the good paper.</p>
HTML
				,
			),
			array(
				'title'    => 'Ink, paper, and a clean impression',
				'duration' => '16 min',
				'content'  => <<<'HTML'
<p>Roll the ink out until the slab sounds the same on every pass. A hungry roller gives you a gray first sheet and a plugged third. If the roller hisses, there is too much ink. Scrape back rather than hoping the paper will take it.</p>
<p>Packing is the whole craft. A tympan that is too soft slurs the serifs. Too hard, and the counters fill. Add one sheet of packing, pull a sheet, and look at the back of the paper. You want a kiss you can feel with a fingernail, not a bruise.</p>
<p>Damp paper prints more kindly than dry paper, and it also cockles if you overdo it. For a short run, a light mist in a closed box for twenty minutes is enough. Write the time on the box. You will not remember.</p>
HTML
				,
			),
			array(
				'title'    => 'A short run without waste',
				'duration' => '14 min',
				'content'  => <<<'HTML'
<p>Count the edition, then add ten sheets for make-ready and five for the mistakes you have not made yet. Number the good paper lightly in pencil on the back so a dropped stack can be put back in order.</p>
<p>Print in a rhythm you can keep. Stopping to answer a message is how a sheet dries in the guides and picks up a second impression in the wrong place. When a sheet is wrong, put it in a separate pile. Do not slide it back into the edition "in case it is fine."</p>
<p>Dry the run flat, with slip sheets if the ink is heavy. The next morning, throw out anything you would not hand to someone. The edition is whatever is left.</p>
HTML
				,
			),
		),
	),
	array(
		'slug'        => 'natural-dye-from-garden-to-cloth',
		'title'       => 'Natural dye, from garden to cloth',
		'level'       => 'Studio',
		'summary'     => 'Mordant cloth, build a small palette from walnut and onion, and keep notes you can repeat.',
		'description' => '<p>Color from the garden is reliable when the notes are. This course is a repeatable sequence for cellulose cloth: mordant, dye, rinse, and a record of what you actually did.</p>',
		'lessons'     => array(
			array(
				'title'    => 'Mordants that keep the color',
				'duration' => '15 min',
				'content'  => <<<'HTML'
<p>A dye bath without a mordant is a stain that leaves in the wash. For cotton and linen, alum is the usual start. Weigh the dry cloth, then weigh the alum as a percentage of that dry weight. Write both numbers down before you fill the pot.</p>
<p>Heat slowly. A bath that boils shocks the cloth and wastes alum. Hold it under a simmer, move the cloth so the folds do not stay folds, and give it the time you wrote in the notes. Guessing "until it looks done" is how two scarves from the same pot come out different.</p>
<p>Rinse until the water runs clear, then dye while the cloth is still damp. Drying it out and rewetting it later works, but it is a different process. Say which one you did.</p>
HTML
				,
			),
			array(
				'title'    => 'A walnut and onion palette',
				'duration' => '20 min',
				'content'  => <<<'HTML'
<p>Onion skins give a clear gold if they are dry and the bath is not crowded. Walnut hulls give brown that goes toward gray when the bath is exhausted, and toward ink when it is fresh. They are a pair because one is bright and one is a ground.</p>
<p>Simmer the skins or hulls in their own pot, strain, and dye in the liquor. Leaving the plant matter in the dye pot gives you specks you will call "texture" once, and then pick off for an hour. Strain.</p>
<p>Dip a strip, wait, and dip again. The second dip is not twice as dark. Note the minutes, not the feeling. Three measured dips will teach you more than one heroic afternoon.</p>
HTML
				,
			),
			array(
				'title'    => 'Rinsing, drying, and the batch note',
				'duration' => '12 min',
				'content'  => <<<'HTML'
<p>Rinse in successive baths until you stop seeing color leave the cloth. One rinse is not a rinse. Hang the cloth out of direct sun if you care about the gold staying gold.</p>
<p>The batch note is the lesson. Cloth weight, mordant weight, dye material and its weight, liquor volume, temperatures if you have them, minutes in each bath, and what the dried cloth looks like in daylight. A note you cannot repeat is a diary entry.</p>
<p>Wash a sample with the soap you actually use. If the sample fades and the scarf does not get washed, you do not know the color yet. The sample is part of the edition.</p>
HTML
				,
			),
		),
	),
	array(
		'slug'        => 'pricing-a-workshop',
		'title'       => 'Pricing a workshop',
		'level'       => 'Practice',
		'summary'     => 'Price a teaching day from the costs you already pay, and write an offer a stranger can accept.',
		'description' => '<p>Most underpriced workshops leave out the day before and the day after. This course is arithmetic and a paragraph of plain language. No brand voice.</p>',
		'lessons'     => array(
			array(
				'title'    => 'What a day in the studio actually costs',
				'duration' => '12 min',
				'content'  => <<<'HTML'
<p>List the costs that show up because the workshop exists: materials each student uses up, the assistant if you need one, the extra insurance, the coffee, the sheets you will spoil in the demo. Then list the costs that exist anyway but should not be invisible: rent for the day, your prep day, and the cleanup.</p>
<p>Divide by the number of students you can actually teach, not the number you wish would sign up. A press course for eight is not a press course for fourteen just because the form has fourteen lines.</p>
<p>Add a margin you can say out loud. If the number embarrasses you, the embarrassment is information. Either the format is too expensive to teach this way, or the price you were about to charge was a favor.</p>
HTML
				,
			),
			array(
				'title'    => 'An offer people can say yes to',
				'duration' => '10 min',
				'content'  => <<<'HTML'
<p>Say what the day is, who it is for, what they leave with, and what they need to already know. "All levels welcome" is a way to spend the first hour on two people. If the course assumes they have stood at a press before, say that.</p>
<p>Put the price next to the date. A price in a later email feels like a correction. Include what is not included, especially materials they keep and tools they must bring.</p>
<p>Stop at a page. A stranger should be able to decide without writing to you. The questions you still receive are the sentences you left out.</p>
HTML
				,
			),
		),
	),
);

$course_ids = array();
foreach ( $courses as $course ) {
	$course_ids[ $course['slug'] ] = fieldnote_seed_course( $course, $elena );
}

$enrolled = get_user_meta( $maya, FIELDNOTE_META_ENROLLED, true );
if ( ! is_array( $enrolled ) || array() === $enrolled ) {
	update_user_meta(
		$maya,
		FIELDNOTE_META_ENROLLED,
		array(
			$course_ids['letterpress-for-small-studios'],
			$course_ids['natural-dye-from-garden-to-cloth'],
		)
	);
}

$completed = get_user_meta( $maya, FIELDNOTE_META_COMPLETE, true );
if ( ! is_array( $completed ) || array() === $completed ) {
	$first_lessons = fieldnote_lessons_for( $course_ids['letterpress-for-small-studios'] );
	if ( isset( $first_lessons[0] ) && $first_lessons[0] instanceof WP_Post ) {
		update_user_meta( $maya, FIELDNOTE_META_COMPLETE, array( (int) $first_lessons[0]->ID ) );
	}
}

	if ( class_exists( 'WP_CLI' ) ) {
		WP_CLI::success( 'Fieldnote demo content is ready.' );
		WP_CLI::log( 'CORS allowed origin: ' . $origin );
		WP_CLI::log( 'Local demo student:     maya  / studio-maya-demo' );
		WP_CLI::log( 'Local demo instructor:  elena / studio-elena-demo' );
		WP_CLI::log( 'These passwords are for this local site only.' );
	}

	update_option( 'fieldnote_demo_seeded', '1' );
}

if ( defined( 'WP_CLI' ) && WP_CLI ) {
	fieldnote_run_seed( fieldnote_seed_origin( isset( $args ) ? $args : array() ) );
}
