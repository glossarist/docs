# 07 - Restore IEV Gemfile to point to GitHub

**Status: DONE** — Reference#plain? fix landed as the Citation::Ref serialization rework on glossarist-ruby main; iev Gemfile now auto-detects local checkout vs released gem (>= 2.8.15)

After re-exporting the IEV dataset, restore the Gemfile to point to the GitHub repo instead of local path.

```ruby
# In iev/Gemfile, change back to:
gem "glossarist", git: "https://github.com/glossarist/glossarist-ruby.git",
                 branch: "main"
```

Also: commit and push the Reference#plain? fix to the glossarist-ruby repo so it's available on the main branch.
