import {renderToString} from "react-dom/server"

export type LowStockItem = { name: string; location: string; amount: number; minimum: number }

export const Text = (props: { items: LowStockItem[] }) => {
  let textBody = ""
  textBody += "Hello,\n"
  textBody += `You have ${props.items.length} item(s) running low in your storage:\n`
  textBody += "Please consider restocking these items soon.\n"

  for (const item of props.items) {
    textBody+=`• ${item.name} in ${item.location}: ${item.amount} remaining (minimum: ${item.minimum})`
  }

  textBody += "Best regards,"
  textBody += "Storage App"
  return textBody
}

export const Html = (props: {items: LowStockItem[]}) => {
  const html = (
    <html lang="en">
      <body>
        <div style={{fontFamily: "Arial, sans-serif", maxWidth: "600px", margin: "0 auto"}}>
          <h2 style={{ color: "#d73527" }}>Low Stock Alert</h2>
          <p>Hello,</p>
          <p>You have <strong>{props.items.length}</strong> item(s) running low in your storage:</p>
          <ul>
            {props.items.map((item) => (<li key={item.name}><strong>{item.name}</strong> in {item.location}: {item.amount} remaining <em>(minimum: {item.minimum})</em></li>))}
          </ul>
          <p>Please consider restocking these items soon.</p>
          <hr style={{border: "none", borderTop: "1px solid #eee", margin: "20px 0"}} />
          <p style={{color: "#6c757d", "fontSize": "12px"}}>
            This is an automated notification from Storage App.<br/>
            You can adjust your notification preferences in the app settings.
          </p>
        </div>
      </body>
    </html>
  )

  return renderToString(html)
}
