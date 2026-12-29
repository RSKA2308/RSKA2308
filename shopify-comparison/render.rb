# Run with the open-source Liquid engine. Stand-ins only for Shopify filters.
require "json"
require "liquid"
require "cgi"

module StoreFilters
  def money_with_currency(cents)
    format("%.2f USD", cents / 100.0)
  end

  def image_url(path, options)
    "#{path}?width=#{options.fetch("width")}"
  end

  def image_tag(url, options)
    %(<img src="#{CGI.escapeHTML(url)}" loading="#{options.fetch("loading")}">)
  end
end

source = File.read(File.join(__dir__, "sections/product-comparison.liquid"))
schema = JSON.parse(source.split("{% schema %}").last.split("{% endschema %}").first)
raise "Invalid preset" unless schema["presets"].first["blocks"].size <= schema["max_blocks"]
markup = source.split("{% stylesheet %}").first
template = Liquid::Template.parse(markup, error_mode: :strict)

def choice(title, available, price, note)
  product = {
    "title" => title, "url" => "/products/sample", "price_min" => price,
    "price_varies" => available, "available" => available,
    "featured_image" => available ? "/sample.png" : nil
  }
  { "settings" => { "product" => product, "note" => note } }
end

render = lambda do |blocks, notes, editor|
  data = {
    "section" => { "id" => "one", "blocks" => blocks,
                   "settings" => { "heading" => "Tea & coffee", "show_notes" => notes } },
    "request" => { "design_mode" => editor }
  }
  template.render!(data, filters: [StoreFilters], strict_filters: true)
end

empty = { "settings" => {} }
items = [choice("Cup <A>", true, 1299, "Desk & travel"), empty,
         choice("Pot", false, 4500, nil)]
html = render.call(items, true, false)
raise "Column alignment" unless html.scan('<th scope="col"').size == 3 && html.scan("<td>").size == 6
raise "Escaping" unless html.include?("Cup &lt;A&gt;") && html.include?("Desk &amp; travel")
raise "Pricing" unless html.include?("From 12.99 USD") && html.include?("45.00 USD")
raise "Availability" unless html.scan("View options").size == 1 && html.include?("Sold out")
raise "Image fallback" unless html.scan("<img").size == 1
raise "Hidden notes" if render.call(items, false, false).include?("Best for")
raise "Empty storefront" unless render.call([empty], true, false).strip.empty?
raise "Editor guidance" unless render.call([], false, true).include?("Add a product")
puts "Comparison render checks passed"
