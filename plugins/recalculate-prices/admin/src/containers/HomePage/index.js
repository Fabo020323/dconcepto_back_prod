import React, { useState, memo } from "react"
import "./index.css"

const HomePage = () => {
    const [calculatingPrices, setCalculatingPrices] = useState(false)

    const recalculatePrices = async () => {
        setCalculatingPrices(true)

        try {
            const response = await (
                await fetch(`${strapi.backendURL}/recalculate-all-prices`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        // Authorization: `Bearer ${cookie.get("token")}`,
                    },
                })
            ).json()
            if (response && response.error) {
                throw Error()
            }

            alert("Precios actualizados correctamente")
        } catch {
            alert("Error")
        }

        setCalculatingPrices(false)
    }

    return (
        <div className="recalculate-prices">
            <h1>Recalcular precios</h1>
            <button
                type="button"
                onClick={calculatingPrices ? () => {} : recalculatePrices}
            >
                {calculatingPrices ? "Recalculando" : "Recalcular precios"}
            </button>
        </div>
    )
}

export default memo(HomePage)
