require "bundler/setup"
require "stackprof"
require "lutaml/model"
require "lutaml/yaml"
require "glossarist"
require "glossarist/v3"

CORPUS = "/Users/mulgogi/src/glossarist/isotc211-glossary/concepts"
FILES = Dir.glob(File.join(CORPUS, "*.yaml")).sort.first(400)
$raws = FILES.map { |f| File.read(f, encoding: "utf-8") }
3.times { $raws.first(50).each { |r| Glossarist::V3::ConceptDocument.from_yamls(r) } }

mode = ARGV[0]
out = ARGV[1]
profile = StackProf.run(mode: mode.to_sym, interval: mode == "cpu" ? 500 : 1) do
  $raws.each { |r| Glossarist::V3::ConceptDocument.from_yamls(r) }
end
total = profile[:samples]
File.open(out, "w") do |f|
  f.puts "mode=#{mode} samples=#{total}"
  metric = mode == "object" ? :samples : :total_samples
  profile[:frames].values.select { |fr| fr[metric].to_i.positive? }
                   .sort_by { |fr| -fr[metric].to_i }.first(30).each do |fr|
    f.puts format("%9d  %5.1f%%  %s", fr[metric].to_i, 100.0 * fr[metric].to_i / total, fr[:name])
  end
end
puts "#{out} done"
