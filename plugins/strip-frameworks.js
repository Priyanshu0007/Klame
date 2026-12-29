const { withPodfile } = require('expo/config-plugins');
const { mergeContents } = require('@expo/config-plugins/build/utils/generateCode');

/**
 * React Native, Hermes and Expo come as finished frameworks that still carry their symbols, and
 * Xcode only removes the app's own. This removes theirs from archives. A copy goes to the archive's
 * dSYMs first, so crash reports can still name what is in them.
 */
const script = String.raw`
set -e
# Only for archives: other builds are not sent to anyone.
[ "$ACTION" = "install" ] || exit 0

for framework in "$TARGET_BUILD_DIR/$FRAMEWORKS_FOLDER_PATH"/*.framework; do
  name="$(basename "$framework" .framework)"
  binary="$framework/$name"
  [ -f "$binary" ] || continue
  symbols="$DWARF_DSYM_FOLDER_PATH/$name.framework.dSYM"
  # It warns about every file that stayed behind on the computer that built the framework.
  [ -d "$symbols" ] || xcrun dsymutil "$binary" -o "$symbols" 2>/dev/null
  xcrun strip -rSTx "$binary"
  # Changing a framework breaks its signature.
  if [ -n "$EXPANDED_CODE_SIGN_IDENTITY" ] && [ "$CODE_SIGNING_ALLOWED" != "NO" ]; then
    xcrun codesign --force --sign "$EXPANDED_CODE_SIGN_IDENTITY" --preserve-metadata=identifier,entitlements,flags "$framework"
  fi
done
`;

module.exports = (config) =>
  withPodfile(config, (config) => {
    config.modResults.contents = mergeContents({
      src: config.modResults.contents,
      tag: 'strip-frameworks',
      // CocoaPods puts this after the phase that copies the frameworks into the app.
      newSrc: `  script_phase :name => 'Strip frameworks', :always_out_of_date => '1', :script => <<~'SH'\n${script.trim()}\n  SH`,
      anchor: /^\s*post_install do \|installer\|/,
      offset: 0,
      comment: '#',
    }).contents;
    return config;
  });
