require "bundler/setup"
require "memory_profiler"
require "lutaml/model"
require "lutaml/yaml"
require "glossarist"
require "glossarist/v3"

CORPUS = "/Users/mulgogi/src/glossarist/isotc211-glossary/concepts"
FILES = Dir.glob(File.join(CORPUS, "*.yaml")).sort.first(100)
$raws = FILES.map { |f| File.read(f, encoding: "utf-8") }
3.times { $raws.first(30).each { |r| Glossarist::V3::ConceptDocument.from_yamls(r) } }

report = MemoryProfiler.report do
  $raws.each { |r| Glossarist::V3::ConceptDocument.from_yamls(r) }
end
puts "total allocated: #{report.total_allocated}, retained: #{report.total_retained}"
report.allocated_objects_by_location.first(25).each do |e|
  puts format("%8d  %s", e[:count], e[:data])
end
