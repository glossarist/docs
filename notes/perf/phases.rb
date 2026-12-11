require "bundler/setup"
require "lutaml/model"
require "glossarist"
require "glossarist/v3"

CORPUS = "/Users/mulgogi/src/glossarist/isotc211-glossary/concepts"
FILES = Dir.glob(File.join(CORPUS, "*.yaml")).sort

def ms
  t0 = Process.clock_gettime(Process::CLOCK_MONOTONIC)
  yield
  ((Process.clock_gettime(Process::CLOCK_MONOTONIC) - t0) * 1000).round(1)
end

t_read = ms { $raws = FILES.map { |f| File.read(f, encoding: "utf-8") } }
puts format("read %d files: %.1f ms (%.3f ms/file)", FILES.size, t_read, t_read / FILES.size)

t_parse = ms do
  require "lutaml/yaml"
  $docs = $raws.map { |r| Lutaml::Model::AdapterResolver.adapter_for(:yaml).parse(r) }
end
puts format("yeptris parse all: %.1f ms (%.3f ms/file)", t_parse, t_parse / FILES.size)

t_mat = ms { $models = $raws.map { |r| Glossarist::V3::ConceptDocument.from_yamls(r) } }
puts format("from_yamls all: %.1f ms (%.3f ms/doc)", t_mat, t_mat / FILES.size)

t_e2e = ms { $raws.each { |r| Glossarist::V3::ConceptDocument.from_yamls(r) } }
puts format("end-to-end warm: %.1f ms (%.3f ms/doc)", t_e2e, t_e2e / FILES.size)
puts "models: #{$models.size}, first concept id: #{$models.first.concept&.object_id && "ok"}"
