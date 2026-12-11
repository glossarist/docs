require "bundler/setup"
require "memory_profiler"
require "lutaml/model"
require "lutaml/yaml"
require "glossarist"
require "glossarist/v3"

CORPUS = "/Users/mulgogi/src/glossarist/isotc211-glossary/concepts"
FILES = Dir.glob(File.join(CORPUS, "*.yaml")).sort.first(60)
$raws = FILES.map { |f| File.read(f, encoding: "utf-8") }
3.times { $raws.first(20).each { |r| Glossarist::V3::ConceptDocument.from_yamls(r) } }
GC.start

report = MemoryProfiler.report do
  $raws.each { |r| Glossarist::V3::ConceptDocument.from_yamls(r) }
end
File.open("/Users/mulgogi/src/glossarist/perf/mem.txt", "w") do |f|
  f.puts "total allocated: #{report.total_allocated} (retained #{report.total_retained}) for 60 docs"
  f.puts "== top allocated =="
  report.allocated_objects_by_location.first(25).each { |e| f.puts format("%9d  %s", e[:count], e[:data]) }
end
puts "done"
