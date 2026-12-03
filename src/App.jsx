import { useMemo, useState } from 'react'

const categories = ['All', 'Groceries', 'Dates & Dry Fruits', 'Pantry', 'Personal Care']

const products = [
  { id: 1, name: 'Ajwa Dates', category: 'Dates & Dry Fruits', detail: 'Premium dates · 500 g', price: 499, tag: 'Popular', symbol: '🌴' },
  { id: 2, name: 'Raw Forest Honey', category: 'Pantry', detail: 'Pure honey · 250 g', price: 249, tag: 'Natural', symbol: '🍯' },
  { id: 3, name: 'Premium Basmati Rice', category: 'Groceries', detail: 'Long grain · 1 kg', price: 159, tag: 'Daily essential', symbol: '🌾' },
  { id: 4, name: 'Almonds', category: 'Dates & Dry Fruits', detail: 'Whole almonds · 250 g', price: 229, tag: 'Fresh pick', symbol: '🥜' },
  { id: 5, name: 'Olive Oil', category: 'Pantry', detail: 'Extra virgin · 250 ml', price: 349, tag: 'Quality choice', symbol: '🫒' },
  { id: 6, name: 'Miswak', category: 'Personal Care', detail: 'Natural oral care · Pack of 3', price: 99, tag: 'Traditional', symbol: '🌿' },
]

const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value)

export default function App() {
  const [category, setCategory] = useState('All')
  const [cart, setCart] = useState({})
  const [notice, setNotice] = useState('')

  const visibleProducts = useMemo(
    () => category === 'All' ? products : products.filter((product) => product.category === category),
    [category],
  )
  const count = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0)
  const total = products.reduce((sum, product) => sum + product.price * (cart[product.id] || 0), 0)

  function addToCart(product) {
    setCart((current) => ({ ...current, [product.id]: (current[product.id] || 0) + 1 }))
    setNotice(product.name + ' added to your basket')
    window.setTimeout(() => setNotice(''), 2200)
  }

  return (
    <div className="site-shell">
      <div className="topline">Thoughtfully selected halal essentials · Bengaluru, India</div>
      <header className="header wrap">
        <a className="brand" href="#" aria-label="Rizq e Halal home">
          <span className="brand-mark">ر</span>
          <span><strong>Rizq e Halal</strong><small>GOODNESS IN EVERY CHOICE</small></span>
        </a>
        <nav aria-label="Main navigation">
          <a href="#shop">Shop</a>
          <a href="#promise">Our promise</a>
          <a href="#contact">Contact</a>
        </nav>
        <div className="cart-pill" aria-live="polite">Basket <b>{count}</b></div>
      </header>

      <main>
        <section className="hero wrap">
          <div className="hero-copy">
            <span className="eyebrow">A BETTER WAY TO SHOP</span>
            <h1>Good choices.<br /><em>Halal living.</em></h1>
            <p>Discover everyday essentials selected with care, quality and trust at heart.</p>
            <a className="primary-button" href="#shop">Explore the collection <span>↗</span></a>
            <div className="hero-note"><span className="note-icon">✦</span> Made for mindful everyday living</div>
          </div>
          <div className="hero-art" aria-label="Illustration of dates, leaves and a shopping basket">
            <div className="art-circle"></div>
            <div className="art-card art-card-one">☾<span>HALAL<br />& TRUSTED</span></div>
            <div className="art-basket">🧺</div>
            <div className="art-card art-card-two">✦<span>QUALITY<br />FIRST</span></div>
            <div className="art-caption">THE GOODNESS<br />OF SIMPLE THINGS</div>
          </div>
        </section>

        <section className="trust-strip">
          <div className="wrap trust-items">
            <span>✦ Carefully selected</span><span>◈ Quality focused</span><span>♡ Customer first</span><span>⌂ Bengaluru based</span>
          </div>
        </section>

        <section className="shop-section wrap" id="shop">
          <div className="section-heading">
            <div><span className="eyebrow">THE COLLECTION</span><h2>Everyday goodness</h2></div>
            <p>A small beginning, with quality at the centre of every choice.</p>
          </div>
          <div className="filters" aria-label="Filter products">
            {categories.map((item) => <button key={item} className={category === item ? 'filter active' : 'filter'} onClick={() => setCategory(item)}>{item}</button>)}
          </div>
          <div className="product-grid">
            {visibleProducts.map((product) => (
              <article className="product-card" key={product.id}>
                <div className="product-art"><span className="product-tag">{product.tag}</span><span className="product-symbol">{product.symbol}</span></div>
                <div className="product-info">
                  <span className="product-category">{product.category}</span>
                  <h3>{product.name}</h3>
                  <p>{product.detail}</p>
                  <div className="product-bottom"><strong>{money(product.price)}</strong><button onClick={() => addToCart(product)} aria-label={'Add ' + product.name + ' to basket'}>＋</button></div>
                </div>
              </article>
            ))}
          </div>
          <p className="demo-note">Demo catalogue · Product names, prices and availability are sample content and will be confirmed before launch.</p>
        </section>

        <section className="promise" id="promise">
          <div className="wrap promise-inner">
            <span className="eyebrow">OUR PROMISE</span>
            <h2>Trust is the most important<br />thing we put in your basket.</h2>
            <p>We are building a thoughtful shopping experience centred on clear information, responsible sourcing and helpful service.</p>
          </div>
        </section>

        <section className="contact-section wrap" id="contact">
          <div><span className="eyebrow">LET'S CONNECT</span><h2>We're just a message away.</h2><p>Have a question about a product or an order? Get in touch with our team.</p></div>
          <a className="outline-button" href="mailto:hello@rizqehalal.example">Contact us <span>↗</span></a>
        </section>
      </main>

      <footer className="footer"><div className="wrap footer-inner"><a className="brand footer-brand" href="#"><span className="brand-mark">ر</span><span><strong>Rizq e Halal</strong><small>GOODNESS IN EVERY CHOICE</small></span></a><span>© {new Date().getFullYear()} Rizq e Halal. Built with care.</span></div></footer>

      {count > 0 && <aside className="basket-summary" aria-live="polite"><span>{count} item{count === 1 ? '' : 's'} · <strong>{money(total)}</strong></span><button onClick={() => setNotice('Checkout will be enabled after secure ordering and payment are connected.')}>View basket</button></aside>}
      {notice && <div className="toast" role="status">{notice}</div>}
    </div>
  )
}