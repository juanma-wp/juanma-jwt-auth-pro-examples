=== Fieldnote ===
Contributors: fieldnote
Requires at least: 6.2
Requires PHP: 7.4
Stable tag: 1.2.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Teacher and Student roles, courses, and lessons for the Fieldnote example.

== Description ==

Fieldnote registers a Student role and a Teacher role, and two custom post types that the core REST API exposes as `/wp/v2/courses` and `/wp/v2/lessons`.

Install [JuanMa JWT Auth Pro](https://wordpress.org/plugins/juanma-jwt-auth-pro/) 1.3.0 as well. This plugin does not sign users in.

Activating the plugin creates the roles and their capabilities. It does not change the site's default role and it does not create sample courses. Sample courses are in `sample/fieldnote-sample.xml`. Import that file with Tools, Import, WordPress. The WordPress Importer plugin asks to be installed the first time.

The development mail log is not part of this plugin.

== Installation ==

1. Install and activate JuanMa JWT Auth Pro 1.3.0.
2. Upload this folder to `wp-content/plugins/fieldnote-courses`, or upload the zip on Plugins, Add New, Upload Plugin.
3. Activate Fieldnote. Student and Teacher exist from that moment.
4. Optional: set Settings, General, New User Default Role to Student, and allow anyone to register, if new accounts from wp-login.php should be students.
5. Optional: import `sample/fieldnote-sample.xml`.

== Changelog ==

= 1.2.0 =
Roles are created on activation. A sample WXR file is included. The dev-only mail log is not in this package.
