/*
From Uiverse.io by Nawsome - https://uiverse.io/Nawsome/curly-goose-54
MIT License, Copyright (c) Nawsome
Adapted: replaced static "Loading" text with horizontal progressive running/filling line.
*/
import './DocumentScannerLoader.css'

const PAGE_PATH =
  'M90,0 L90,120 L11,120 C4.92486775,120 0,115.075132 0,109 L0,11 C0,4.92486775 4.92486775,0 11,0 L90,0 Z M71.5,81 L18.5,81 C17.1192881,81 16,82.1192881 16,83.5 C16,84.8254834 17.0315359,85.9100387 18.3356243,85.9946823 L18.5,86 L71.5,86 C72.8807119,86 74,84.8807119 74,83.5 C74,82.1745166 72.9684641,81.0899613 71.6643757,81.0053177 L71.5,81 Z M71.5,57 L18.5,57 C17.1192881,57 16,58.1192881 16,59.5 C16,60.8254834 17.0315359,61.9100387 18.3356243,61.9946823 L18.5,62 L71.5,62 C72.8807119,62 74,60.8807119 74,59.5 C74,58.1192881 72.8807119,57 71.5,57 Z M71.5,33 L18.5,33 C17.1192881,33 16,34.1192881 16,35.5 C16,36.8254834 17.0315359,37.9100387 18.3356243,37.9946823 L18.5,38 L71.5,38 C72.8807119,38 74,36.8807119 74,35.5 C74,34.1192881 72.8807119,33 71.5,33 Z'

export default function DocumentScannerLoader({ progress = 0, running = false, children }) {
  const clamped = Math.max(0, Math.min(100, progress))

  return (
    <div className="docorg-doc-loader-wrap w-full">
      {running ? (
        <div className="docorg-doc-loader" aria-hidden="true">
          <div className="docorg-doc-loader-box">
            <ul>
              {[0, 1, 2, 3, 4, 5].map(idx => (
                <li key={idx}>
                  <svg fill="currentColor" viewBox="0 0 90 120">
                    <path d={PAGE_PATH} />
                  </svg>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}

      <div className="min-w-0 flex-1 space-y-2.5">
        {children}
        <div
          className="docorg-fill-track"
          role="progressbar"
          aria-valuenow={Math.round(clamped)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className={`docorg-fill-bar ${running ? 'docorg-fill-bar--active' : ''}`}
            style={{ width: `${clamped}%` }}
          />
        </div>
      </div>
    </div>
  )
}
