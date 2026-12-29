# Shopify product comparison

A shopper choosing between a travel cup and a teapot can compare price, availability and intended use without opening every product page. A merchant chooses the columns in the theme editor. The section uses Liquid and CSS with no client-side requests.

[Section source](sections/product-comparison.liquid) · [Rendering checks](render.rb)

## Try it in an unpublished Online Store 2.0 theme

1. Copy `sections/product-comparison.liquid` into the theme’s sections folder.
2. Choose **Add section → Product comparison** and select two products in the starter blocks. Reorder them or add up to four.
3. Give each a short “Best for” note. Toggle the row off to compare only price and availability.
4. Preview a sold-out item, a product with multiple prices and a product without an image. Tab to the comparison region on a narrow screen to check horizontal scrolling.

A product with variable pricing shows its minimum price with “From”. The link opens variant selection because the lowest-priced variant may be sold out. Empty blocks leave no gaps. When all blocks are empty, only the editor shows instructions.

## Test scope

From this folder run `gem install liquid -v '~> 5.6'` and `ruby render.rb`. The test parses the section schema and renders fictional products with the open-source Liquid engine. Small substitutes stand in for Shopify money and image filters. Currency formatting, CDN output, translated labels and theme-specific styling need a storefront preview before deployment. Labels in this example are English.
