'use client'
import React, { useState, useEffect } from 'react'
import { ComposableMap, Geographies, Geography, Sphere, Graticule } from 'react-simple-maps'

export default function Map() {
  // longitude state for full 360° rotation
  const [long, setLong] = useState(20)

  // The useEffect isn't useless, but serves a different purpose than your current rotation.
  // It would rotate the MAP PROJECTION itself (countries moving across the globe)
  // Currently your rotation is just rotating the entire container with CSS.
//   useEffect(() => {
//     let frame: number
//     const animate = () => {
//       setLong(prev => (prev + 0.2) % 360)
//       frame = requestAnimationFrame(animate)
//     }
//     frame = requestAnimationFrame(animate)
//     return () => cancelAnimationFrame(frame)
//   }, [])

  return (
    <ComposableMap
      projection="geoOrthographic"
      projectionConfig={{
        scale: 140,
        rotate: [long, -25, 0]  // [longitude, latitude, roll]
      }}
      width={288}    // match .w-72 container (72 * 4px)
      height={288}   // match .h-72 container
    >
      <Sphere
        id="sphere"
        fill="#E5E7EB"
        stroke="#9CA3AF"
        strokeWidth={2}
      />

      <Graticule stroke="#9CA3AF" strokeWidth={0.5} />
      <Geographies geography="https://unpkg.com/world-atlas@2/countries-50m.json">
        {({ geographies }) =>
          geographies.map((geo) => (
            <Geography
              key={geo.rsmKey}
              geography={geo}
              fill="#9CA3AF"
              stroke="#E5E7EB"
              strokeWidth={0.5}
            />
          ))
        }
      </Geographies>
    </ComposableMap>
  )
}

