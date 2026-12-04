import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'

const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value || 0))
const statuses = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled']

export default function AdminPanel() {
  const [orders, setOrders] = useState([])
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState('')
  const [form, setForm] = useState({ name: '', price: '', unit: 'piece', stock_quantity: '0', category_id: '', description: '' })

  async function loadDashboard() {
    setLoading(true)
    const [orderResult, productResult, categoryResult] = await Promise.all([
      supabase.from('orders').select('id,order_number,user_id,shipping_address,subtotal,delivery_fee,total,status,payment_status,created_at,order_items(product_name,unit_price,quantity,line_total)').order('created_at', { ascending: false }).limit(100),
      supabase.from('products').select('id,name,price,unit,stock_quantity,is_active').order('created_at', { ascending: false }),
      supabase.from('categories').select('id,name').eq('is_active', true).order('sort_order'),
    ])
    if (orderResult.error) setMessage('Orders: ' + orderResult.error.message)
    else setOrders(orderResult.data || [])
    if (productResult.error) setMessage('Products: ' + productResult.error.message)
    else setProducts(productResult.data || [])
    if (categoryResult.error) setMessage('Categories: ' + categoryResult.error.message)
    else setCategories(categoryResult.data || [])
    setLoading(false)
  }

  useEffect(() => { loadDashboard() }, [])

  async function changeStatus(orderId, status) {
    setBusy(orderId)
    setMessage('')
    const { error } = await supabase.from('orders').update({ status, updated_at: new Date().toISOString() }).eq('id', orderId)
    if (error) setMessage(error.message)
    else {
      setOrders(current => current.map(order => order.id === orderId ? { ...order, status } : order))
      setMessage('Order status updated.')
    }
    setBusy('')
  }

  async function addProduct(event) {
    event.preventDefault()
    setBusy('product')
    setMessage('')
    const slug = form.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    const { error } = await supabase.from('products').insert({
      name: form.name.trim(), slug, price: Number(form.price), unit: form.unit.trim(),
      stock_quantity: Number(form.stock_quantity), category_id: form.category_id || null,
      description: form.description.trim() || null, is_active: true,
    })
    if (error) setMessage(error.message)
    else {
      setForm({ name: '', price: '', unit: 'piece', stock_quantity: '0', category_id: '', description: '' })
      setMessage('Product added to the catalogue.')
      await loadDashboard()
    }
    setBusy('')
  }

  async function toggleProduct(product) {
    setBusy(product.id)
    const { error } = await supabase.from('products').update({ is_active: !product.is_active, updated_at: new Date().toISOString() }).eq('id', product.id)
    if (error) setMessage(error.message)
    else setProducts(current => current.map(item => item.id === product.id ? { ...item, is_active: !item.is_active } : item))
    setBusy('')
  }

  const pendingCount = orders.filter(order => order.status === 'pending').length
  const revenue = orders.filter(order => order.status !== 'cancelled').reduce((sum, order) => sum + Number(order.total || 0), 0)

  return <section className="admin-section" id="admin">
    <div className="wrap admin-wrap">
      <div className="admin-heading"><div><span className="eyebrow">STORE MANAGEMENT</span><h2>Admin dashboard</h2><p>Manage orders, catalogue and stock from one place.</p></div><button className="outline-button" onClick={loadDashboard}>Refresh data ↻</button></div>
      {message && <p className="admin-message" role="status">{message}</p>}
      <div className="admin-stats">
        <article><small>ORDERS</small><strong>{orders.length}</strong></article>
        <article><small>NEED REVIEW</small><strong>{pendingCount}</strong></article>
        <article><small>ACTIVE PRODUCTS</small><strong>{products.filter(p => p.is_active).length}</strong></article>
        <article><small>ORDER VALUE*</small><strong>{money(revenue)}</strong></article>
      </div>
      <div className="admin-grid">
        <div className="admin-card">
          <div className="admin-card-heading"><h3>Recent orders</h3><span>{orders.length} shown · max 100</span></div>
          {loading ? <p>Loading orders…</p> : orders.length === 0 ? <p>No customer orders yet.</p> : <div className="admin-order-list">
            {orders.map(order => <article className="admin-order" key={order.id}>
              <div className="admin-order-top"><strong>{order.order_number}</strong><b>{money(order.total)}</b></div>
              <small>{new Date(order.created_at).toLocaleString('en-IN')} · {order.payment_status} payment</small>
              <p>{order.shipping_address?.full_name || 'Customer'} · {order.shipping_address?.phone || 'No phone'}<br />{order.shipping_address?.address_line || ''}, {order.shipping_address?.city || ''} {order.shipping_address?.postal_code || ''}</p>
              <ul>{(order.order_items || []).map((item, index) => <li key={index}>{item.product_name} × {item.quantity} — {money(item.line_total)}</li>)}</ul>
              <div className="admin-order-bottom"><span>Order status</span><select value={order.status} disabled={busy === order.id} onChange={event => changeStatus(order.id, event.target.value)}>{statuses.map(status => <option key={status} value={status}>{status}</option>)}</select></div>
            </article>)}
          </div>}
        </div>
        <div className="admin-side">
          <div className="admin-card">
            <div className="admin-card-heading"><h3>Add a product</h3></div>
            <form className="admin-product-form" onSubmit={addProduct}>
              <label>Product name<input required value={form.name} onChange={e => setForm({...form,name:e.target.value})} /></label>
              <div className="admin-form-row"><label>Price (₹)<input required type="number" min="0.01" step="0.01" value={form.price} onChange={e => setForm({...form,price:e.target.value})} /></label><label>Stock<input required type="number" min="0" step="1" value={form.stock_quantity} onChange={e => setForm({...form,stock_quantity:e.target.value})} /></label></div>
              <div className="admin-form-row"><label>Unit<input required value={form.unit} onChange={e => setForm({...form,unit:e.target.value})} placeholder="500 g" /></label><label>Category<select value={form.category_id} onChange={e => setForm({...form,category_id:e.target.value})}><option value="">Choose category</option>{categories.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label></div>
              <label>Description<textarea rows="3" value={form.description} onChange={e => setForm({...form,description:e.target.value})} /></label>
              <button className="checkout-button" disabled={busy === 'product'}>{busy === 'product' ? 'Saving…' : 'Add product'}</button>
            </form>
          </div>
          <div className="admin-card">
            <div className="admin-card-heading"><h3>Product catalogue</h3><span>{products.length} total</span></div>
            <div className="admin-product-list">{products.map(product => <div className="admin-product-row" key={product.id}><div><strong>{product.name}</strong><small>{money(product.price)} / {product.unit} · Stock {product.stock_quantity}</small></div><button disabled={busy === product.id} className={product.is_active ? 'status-toggle active' : 'status-toggle'} onClick={() => toggleProduct(product)}>{product.is_active ? 'Active' : 'Hidden'}</button></div>)}</div>
          </div>
        </div>
      </div>
      <p className="admin-footnote">*Order value is the total of the latest 100 non-cancelled orders shown here. Payment is not integrated yet; payment status remains pending until verified separately.</p>
    </div>
  </section>
}
