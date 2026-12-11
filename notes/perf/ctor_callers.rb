require "bundler/setup"
require "lutaml/model"
require "lutaml/yaml"
require "glossarist"
require "glossarist/v3"

counts = Hash.new(0)
module Lutaml
  module Model
    module Serialize
      module Builder
        def initialize(attrs = EMPTY_HASH, options = EMPTY_HASH, &block)
          caller = caller_locations(1, 3).map { |l| "#{l.path.sub(%r{.*/lib/}, "lib/")}:#{l.lineno}" }.join(" <- ")
          ::COUNTS[caller] += 1
          super
        end
      end
    end
  end
end
COUNTS = counts

CORPUS = "/Users/mulgogi/src/glossarist/isotc211-glossary/concepts"
FILES = Dir.glob(File.join(CORPUS, "*.yaml")).sort.first(60)
$raws = FILES.map { |f| File.read(f, encoding: "utf-8") }
3.times { $raws.first(20).each { |r| Glossarist::V3::ConceptDocument.from_yamls(r) } }
$raws.each { |r| Glossarist::V3::ConceptDocument.from_yamls(r) }

COUNTS.sort_by { |_, c| -c }.first(8).each { |k, c| puts format("%7d  %s", c, k) }
