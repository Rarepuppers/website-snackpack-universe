# Exercise Git's own path matching without downloading media or running Chromium.
require 'yaml'
require 'open3'
require 'tempfile'

def verify(label, rules, keep, skip)
  Tempfile.create('paths') do |file|
    file.write(rules)
    file.flush
    matches, status = Open3.capture2('git', 'sparse-checkout', 'check-rules', '--no-cone',
      "--rules-file=#{file.path}", stdin_data: (keep + skip).join("\n") + "\n")
    abort "#{label}: cannot evaluate the sparse checkout" unless status.success?
    actual = matches.lines.map(&:strip)
    abort "#{label}: missing #{keep - actual}, unexpected #{actual - keep}" unless actual.sort == keep.sort
  end
end

Dir['.github/workflows/*.{yml,yaml}'].each do |path|
  YAML.safe_load(File.read(path), aliases: true).fetch('jobs').each do |job, config|
    Array(config['steps']).each do |step|
      next unless step['uses'].to_s.start_with?('actions/checkout@')
      label = "#{path} / #{job}"
      options = step.fetch('with', {})
      rules = options['sparse-checkout'].to_s
      abort "#{label}: scope the checkout before running this job" if rules.strip.empty?
      if job == 'integrity'
        condition = /\$\{\{ needs\.changes\.outputs\.pages_only == 'true' && '([^']+)' \|\| '' \}\}/
        pages = %w[apps/example/index.html privacy/example/data-deletion/index.html support/example/overview/index.html
                   play/index.html read/story/index.html play/brain-games/arcade/catalog.js play/funnel.js]
        media = %w[read/story/story.pdf read/story/pages/1.webp play/last-bastion/game-assets/game.js play/labs/example/image.png]
        verify(label + ' pages', rules.gsub(condition) { Regexp.last_match(1) }, pages, media)
        verify(label + ' full', rules.gsub(condition, ''), pages + media, [])
      end
      next unless %w[visual-regression publish].include?(job)
      abort "#{label}: expected non-cone patterns" unless options['sparse-checkout-cone-mode'] == false
      keep = %w[play/index.html play/last-bastion/game-assets/game.js play/last-bastion/game-assets/index.css
                apps/peg-pop-pinball/icon.webp play/labs/peg-pop-pinball/index.html read/pip-sits/index.html]
      skip = %w[play/last-bastion/art/raw.png play/last-bastion/playtest-evidence/screenshot.png
                play/last-bastion/dev/src/main.ts play/last-bastion/desktop/package.json]
      books = %w[read/pip-sits/pip-sits.pdf apps/example/assets/screenshots/preview.png]
      if job == 'publish'
        library, rest = (keep + books).partition { |file| file.start_with?('read/') }
        verify(label, rules, rest, skip + library + %w[tests/visual/example.spec.mjs workers/example.js])
        verify(label + ' cache miss', rules + "\n/read/\n", keep + books, skip)
      else
        # Evaluate both branches of the conditional negative patterns.
        condition = /\$\{\{ needs\.changes\.outputs\.arcade_only == 'true' && '([^']+)' \|\| '' \}\}/
        verify(label + ' arcade', rules.gsub(condition) { Regexp.last_match(1) }, keep, skip + books)
        verify(label + ' full', rules.gsub(condition, ''), keep + books, skip)
      end
    end
  end
end

# Existing timing tests sample held input, animation and analytics intervals.
# New waits need an observable condition, or a documented timing requirement.
limits = {
  'last-bastion-functional.spec.mjs' => 18, 'last-bastion-polish-review.spec.mjs' => 2,
  'last-bastion-profile.spec.mjs' => 4, 'site-events.spec.mjs' => 3,
  'arcade-copy.spec.mjs' => 1, 'lilyhook-page.spec.mjs' => 1
}
files = Dir['tests/visual/**/*.mjs']
abort 'Missing visual test checkout' if files.empty?
files.each do |file|
  count = File.read(file).scan(/\.waitForTimeout\s*\(/).size
  limit = limits.fetch(file.delete_prefix('tests/visual/'), 0)
  abort "#{file}: #{count} fixed waits exceed #{limit}. Wait for browser state or use a test clock." if count > limit
end
puts "Verified checkout boundaries and fixed wait limits for #{files.length} browser files."
