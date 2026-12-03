import { useEffect, useMemo, useState } from 'react'
import { isSupabaseConfigured, supabase } from './lib/supabase'

const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value || 0))

export default function App() {
  const [categories, setCategories] = useState([])
  const [products, setProducts] = useState([])
  const [category, setCategory] = useState('All')
  const [cart, setCart] = useState({})
  const [notice, setNotice] = useState('')
  const [basketOpen, setBasketOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState('signin')
  const [authLoading, setAuthLoading] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authMessage, setAuthMessage] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }

    let alive = true
    async function loadStore() {
      const [categoryResult, productResult, sessionResult] = await Promise.all([
        supabase.from('categories').select('id,name,slug').eq('is_active', true).order('sort_order'),
        supabase.from('products').select('id,name,slug,description,price,unit,image_url,stock_quantity,category_id,categories(name)').eq('is_active', true).order('created_at', { ascending: false }),
        supabase.auth.getSession(),
      ])
      if (!alive) return
      if (categoryResult.error) setNotice('Could not load categories: ' + categoryResult.error.message)
      else setCategories(categoryResult.data || [])
      if (productResult.error) setNotice('Could not load products: ' + productResult.error.message)
      else setProducts(productResult.data || [])
      setUser(sessionResult.data?.session?.user || null)
      setLoading(false)
    }
    loadStore()

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null)
    })
    return () => {
      alive = false
      authListener.subscription.unsubscribe()
    }
  }, [])

  const visibleProducts = useMemo(
    () => category === 'All' ? products : products.filter((product) => product.category_id === category),
    [category, products],
  )
  const cartProducts = products.filter((product) => cart[product.id])
  const count = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0)
  const total = cartProducts.reduce((sum, product) => sum + Number(product.price) * (cart[product.id] || 0), 0)

  function addToCart(product) {
    if (Number(product.stock_quantity) < 1) return
    setCart((current) => ({ ...current, [product.id]: Math.min(Number(product.stock_quantity), (current[product.id] || 0) + 1) }))
    setNotice(product.name + ' added to your basket')
    window.setTimeout(() => setNotice(''), 2200)
  }

  function changeQuantity(id, amount) {
    setCart((current) => {
      const product = products.find((item) => item.id === id)
      const next = { ...current, [id]: Math.min(Number(product?.stock_quantity || 0), Math.max(0, (current[id] || 0) + amount)) }
      if (next[id] === 0) delete next[id]
      return next
    })
  }

  async function handleAuth(event) {
    event.preventDefault()
    if (!supabase) return
    setAuthLoading(true)
    setAuthError('')
    setAuthMessage('')
    try {
      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName } },
        })
        if (error) throw error
        if (data.session && data.user) {
          await supabase.from('profiles').upsert({ id: data.user.id, full_name: fullName || null })
          setAuthMessage('Your account has been created and you are signed in.')
          setAuthOpen(false)
        } else {
          setAuthMessage('Account request received. Please check your email to confirm your address, then sign in.')
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        if (data.user) await supabase.from('profiles').upsert({ id: data.user.id })
        setAuthOpen(false)
        setAuthMessage('Welcome back.')
      }
    } catch (error) {
      setAuthError(error.message || 'Something went wrong. Please try again.')
    } finally {
      setAuthLoading(false)
    }
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut()
    if (error) setNotice(error.message)
    else setNotice('You have signed out.')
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
        <div className="header-actions">
          {user ? <button className="account-pill" onClick={signOut}>{user.email} · Sign out</button> : <button className="account-pill" onClick={() => { setAuthMode('signin'); setAuthOpen(true) }}>Sign in</button>}
          <button className="cart-pill" onClick={() => setBasketOpen(true)} aria-label={`Open basket with ${count} items`}>Basket <b>{count}</b></button>
        </div>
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
            <p>Products and availability will be managed from the store database.</p>
          </div>
          <div className="filters" aria-label="Filter products">
            <button className={category === 'All' ? 'filter active' : 'filter'} onClick={() => setCategory('All')}>All</button>
            {categories.map((item) => <button key={item.id} className={category === item.id ? 'filter active' : 'filter'} onClick={() => setCategory(item.id)}>{item.name}</button>)}
          </div>
          {loading ? <p className="catalogue-message">Loading the collection…</p> : !isSupabaseConfigured ? <div className="catalogue-message"><strong>Store connection is not configured yet.</strong><span>We are connecting the secure product catalogue.</span></div> : visibleProducts.length === 0 ? <div className="catalogue-message"><strong>Our first collection is being prepared.</strong><span>New products will appear here as soon as the store team adds them.</span></div> : (
            <div className="product-grid">
              {visibleProducts.map((product) => (
                <article className="product-card" key={product.id}>
                  <div className="product-art">{product.image_url ? <img src={product.image_url} alt={product.name} /> : <span className="product-symbol">✦</span>}</div>
                  <div className="product-info">
                    <span className="product-category">{product.categories?.name || 'Rizq e Halal'}</span>
                    <h3>{product.name}</h3>
                    <p>{product.description || product.unit}</p>
                    <div className="product-bottom"><strong>{money(product.price)}</strong><button disabled={Number(product.stock_quantity) < 1} onClick={() => addToCart(product)} aria-label={'Add ' + product.name + ' to basket'}>{Number(product.stock_quantity) < 1 ? '—' : '＋'}</button></div>
                    {Number(product.stock_quantity) < 1 && <small className="stock-note">Currently unavailable</small>}
                  </div>
                </article>
              ))}
            </div>
          )}
          <p className="demo-note">Only products confirmed by the store team will be listed for sale.</p>
        </section>

        <section className="promise" id="promise">
          <div className="wrap promise-inner">
            <span className="eyebrow">OUR PROMISE</span>
            <h2>Trust is the most important<br />thing we put in your basket.</h2>
            <p>We are building a thoughtful shopping experience centred on clear information, responsible sourcing and helpful service.</p>
          </div>
        </section>

        <section className="contact-section wrap" id="contact">
          <div><span className="eyebrow">LET'S CONNECT</span><h2>We're just a message away.</h2><p>Our verified contact and WhatsApp details will be added before launch.</p></div>
          <button className="outline-button" onClick={() => setNotice('Contact details will be published once the business contact number is confirmed.')}>Contact us <span>↗</span></button>
        </section>
      </main>

      <footer className="footer"><div className="wrap footer-inner"><a className="brand footer-brand" href="#"><span className="brand-mark">ر</span><span><strong>Rizq e Halal</strong><small>GOODNESS IN EVERY CHOICE</small></span></a><span>© {new Date().getFullYear()} Rizq e Halal. Built with care.</span></div></footer>

      {count > 0 && <aside className="basket-summary" aria-live="polite"><span>{count} item{count === 1 ? '' : 's'} · <strong>{money(total)}</strong></span><button onClick={() => setBasketOpen(true)}>View basket</button></aside>}

      {basketOpen && <div className="drawer-backdrop" onClick={() => setBasketOpen(false)}>
        <section className="basket-drawer" role="dialog" aria-modal="true" aria-labelledby="basket-title" onClick={(event) => event.stopPropagation()}>
          <div className="drawer-heading"><div><span className="eyebrow">YOUR SELECTION</span><h2 id="basket-title">Your basket</h2></div><button className="drawer-close" onClick={() => setBasketOpen(false)} aria-label="Close basket">×</button></div>
          {cartProducts.length === 0 ? <p className="empty-basket">Your basket is empty. Explore the collection to add something you love.</p> : <>
            <div className="basket-lines">{cartProducts.map((product) => <div className="basket-line" key={product.id}>
              <span className="basket-line-symbol">✦</span>
              <div className="basket-line-info"><strong>{product.name}</strong><small>{money(product.price)} each</small><div className="quantity-controls"><button onClick={() => changeQuantity(product.id, -1)} aria-label={`Remove one ${product.name}`}>−</button><span>{cart[product.id]}</span><button onClick={() => changeQuantity(product.id, 1)} aria-label={`Add one ${product.name}`}>＋</button></div></div>
              <strong className="line-total">{money(Number(product.price) * cart[product.id])}</strong>
            </div>)}</div>
            <div className="basket-total"><span>Estimated subtotal</span><strong>{money(total)}</strong></div>
            <p className="checkout-note">Secure checkout, delivery charges and payment will be enabled after the order service is connected.</p>
            <button className="checkout-button" onClick={() => { setBasketOpen(false); setNotice(user ? 'Online checkout is being prepared. No order or payment has been placed.' : 'Please sign in before checkout is enabled.'); if (!user) setAuthOpen(true) }}>Continue to checkout</button>
          </>}
        </section>
      </div>}

      {authOpen && <div className="drawer-backdrop auth-backdrop" onClick={() => setAuthOpen(false)}>
        <section className="basket-drawer auth-drawer" role="dialog" aria-modal="true" aria-labelledby="auth-title" onClick={(event) => event.stopPropagation()}>
          <div className="drawer-heading"><div><span className="eyebrow">YOUR ACCOUNT</span><h2 id="auth-title">{authMode === 'signin' ? 'Welcome back' : 'Create account'}</h2></div><button className="drawer-close" onClick={() => setAuthOpen(false)} aria-label="Close sign in">×</button></div>
          <form className="auth-form" onSubmit={handleAuth}>
            {authMode === 'signup' && <label>Full name<input value={fullName} onChange={(event) => setFullName(event.target.value)} autoComplete="name" required /></label>}
            <label>Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required /></label>
            <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'} minLength={8} required /></label>
            {authError && <p className="auth-error">{authError}</p>}
            {authMessage && <p className="auth-message">{authMessage}</p>}
            <button className="checkout-button" type="submit" disabled={authLoading}>{authLoading ? 'Please wait…' : authMode === 'signin' ? 'Sign in' : 'Create account'}</button>
          </form>
          <p className="auth-switch">{authMode === 'signin' ? "New to Rizq e Halal?" : 'Already have an account?'} <button onClick={() => { setAuthMode(authMode === 'signin' ? 'signup' : 'signin'); setAuthError(''); setAuthMessage('') }}>{authMode === 'signin' ? 'Create an account' : 'Sign in'}</button></p>
        </section>
      </div>}
      {notice && <div className="toast" role="status">{notice}</div>}
    </div>
  )
}