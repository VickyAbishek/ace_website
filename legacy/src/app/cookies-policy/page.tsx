import TopBar from '@/components/TopBar';
import NavigationShortcuts from '@/components/NavigationShortcuts';

export default function CookiesPolicyPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <TopBar />
      <div className="max-w-4xl mx-auto px-4 py-20 mt-16">
        <h1 className="text-4xl font-bold text-gray-900 mb-8">Cookies Policy</h1>
        <div className="bg-white rounded-lg shadow-md p-8 space-y-6 text-gray-700">
          <p className="text-sm text-gray-500">
            <strong>Last Updated:</strong> February 19, 2026
          </p>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">1. What Are Cookies?</h2>
            <p>
              Cookies are small text files that are placed on your device when you visit a website. They are widely used to make websites work more efficiently and provide information to website owners. Cookies help us understand how you use our website and improve your browsing experience.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">2. How We Use Cookies</h2>
            <p className="mb-3">
              Ace Group of Institutions uses cookies for several purposes:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>Essential Cookies:</strong> Required for the website to function properly</li>
              <li><strong>Performance Cookies:</strong> Help us understand how visitors interact with our website</li>
              <li><strong>Functionality Cookies:</strong> Remember your preferences and settings</li>
              <li><strong>Analytics Cookies:</strong> Collect information about how you use our website</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">3. Types of Cookies We Use</h2>

            <div className="space-y-4">
              <div className="border-l-4 border-blue-500 pl-4">
                <h3 className="text-lg font-semibold mb-2">Strictly Necessary Cookies</h3>
                <p className="mb-2">
                  These cookies are essential for the website to function and cannot be disabled. They include:
                </p>
                <ul className="list-disc pl-6 space-y-1">
                  <li>Session management cookies</li>
                  <li>Security and authentication cookies</li>
                  <li>Load balancing cookies</li>
                </ul>
              </div>

              <div className="border-l-4 border-green-500 pl-4">
                <h3 className="text-lg font-semibold mb-2">Performance and Analytics Cookies</h3>
                <p className="mb-2">
                  These cookies help us analyze website traffic and user behavior:
                </p>
                <ul className="list-disc pl-6 space-y-1">
                  <li>Google Analytics cookies</li>
                  <li>Page view tracking</li>
                  <li>User interaction metrics</li>
                  <li>Traffic source identification</li>
                </ul>
              </div>

              <div className="border-l-4 border-purple-500 pl-4">
                <h3 className="text-lg font-semibold mb-2">Functionality Cookies</h3>
                <p className="mb-2">
                  These cookies remember your choices and preferences:
                </p>
                <ul className="list-disc pl-6 space-y-1">
                  <li>Language preferences</li>
                  <li>Location settings</li>
                  <li>Form auto-fill information</li>
                  <li>User interface customization</li>
                </ul>
              </div>

              <div className="border-l-4 border-orange-500 pl-4">
                <h3 className="text-lg font-semibold mb-2">Targeting and Advertising Cookies</h3>
                <p className="mb-2">
                  These cookies may be used to deliver relevant advertisements:
                </p>
                <ul className="list-disc pl-6 space-y-1">
                  <li>Interest-based advertising</li>
                  <li>Remarketing campaigns</li>
                  <li>Social media integration</li>
                  <li>Third-party advertising networks</li>
                </ul>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">4. Third-Party Cookies</h2>
            <p className="mb-3">
              We may use third-party services that set cookies on your device, including:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>Google Analytics:</strong> For website analytics and performance tracking</li>
              <li><strong>Social Media Platforms:</strong> Facebook, Twitter, Instagram widgets</li>
              <li><strong>Payment Processors:</strong> For secure payment processing</li>
              <li><strong>Customer Support Tools:</strong> For live chat and support services</li>
            </ul>
            <p className="mt-3">
              These third parties have their own privacy policies and cookie practices. We recommend reviewing their policies for more information.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">5. Cookie Duration</h2>
            <p className="mb-3">Cookies can be either:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>
                <strong>Session Cookies:</strong> Temporary cookies that expire when you close your browser
              </li>
              <li>
                <strong>Persistent Cookies:</strong> Remain on your device for a set period or until manually deleted
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">6. Managing Your Cookie Preferences</h2>
            <p className="mb-3">
              You have several options to manage cookies:
            </p>

            <div className="bg-gray-50 p-4 rounded-lg space-y-3">
              <div>
                <h4 className="font-semibold mb-1">Browser Settings</h4>
                <p className="text-sm">
                  Most browsers allow you to control cookies through their settings. You can:
                </p>
                <ul className="list-disc pl-6 text-sm space-y-1 mt-1">
                  <li>Block all cookies</li>
                  <li>Accept only first-party cookies</li>
                  <li>Delete cookies when closing the browser</li>
                  <li>Clear existing cookies</li>
                </ul>
              </div>

              <div>
                <h4 className="font-semibold mb-1">Browser-Specific Instructions</h4>
                <ul className="list-disc pl-6 text-sm space-y-1">
                  <li><strong>Chrome:</strong> Settings → Privacy and Security → Cookies and other site data</li>
                  <li><strong>Firefox:</strong> Settings → Privacy & Security → Cookies and Site Data</li>
                  <li><strong>Safari:</strong> Preferences → Privacy → Manage Website Data</li>
                  <li><strong>Edge:</strong> Settings → Cookies and site permissions → Cookies and site data</li>
                </ul>
              </div>

              <div>
                <h4 className="font-semibold mb-1">Opt-Out Tools</h4>
                <ul className="list-disc pl-6 text-sm space-y-1">
                  <li>Google Analytics Opt-out: <a href="https://tools.google.com/dlpage/gaoptout" className="text-blue-600 hover:underline" target="_blank" rel="noopener noreferrer">tools.google.com/dlpage/gaoptout</a></li>
                  <li>Network Advertising Initiative: <a href="http://www.networkadvertising.org/choices/" className="text-blue-600 hover:underline" target="_blank" rel="noopener noreferrer">networkadvertising.org</a></li>
                </ul>
              </div>
            </div>

            <p className="mt-3 text-sm bg-yellow-50 p-3 rounded border border-yellow-200">
              <strong>Note:</strong> Blocking or deleting cookies may affect your experience on our website and limit certain features.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">7. Do Not Track Signals</h2>
            <p>
              Some browsers include a &quot;Do Not Track&quot; (DNT) feature. Currently, there is no industry standard for how to respond to DNT signals. We do not currently respond to DNT signals but may do so in the future as standards develop.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">8. Updates to This Cookies Policy</h2>
            <p>
              We may update this Cookies Policy from time to time to reflect changes in technology, legal requirements, or our business practices. We will post any changes on this page with an updated revision date. We encourage you to review this policy periodically.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">9. Your Consent</h2>
            <p>
              By using our website, you consent to our use of cookies as described in this policy. If you do not agree with our use of cookies, you should adjust your browser settings or refrain from using our website.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">10. More Information</h2>
            <p className="mb-3">
              For more information about cookies and how they work, visit:
            </p>
            <ul className="list-disc pl-6 space-y-1">
              <li><a href="https://www.allaboutcookies.org" className="text-blue-600 hover:underline" target="_blank" rel="noopener noreferrer">www.allaboutcookies.org</a></li>
              <li><a href="https://www.youronlinechoices.eu" className="text-blue-600 hover:underline" target="_blank" rel="noopener noreferrer">www.youronlinechoices.eu</a></li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">11. Contact Us</h2>
            <p className="mb-3">
              If you have questions about our use of cookies, please contact us:
            </p>
            <div className="bg-gray-50 p-4 rounded-lg">
              <p><strong>Ace Group of Institutions</strong></p>
              <p>Ground Floor, 166, Govindarasu Naicker St</p>
              <p>Opposite to Shanmuga Theatre, Kuyavarpalayam</p>
              <p>Puducherry, 605013, India</p>
              <p className="mt-2">Email: office@acegroupofinstitute.in</p>
              <p>Phone: +91 94888 19301</p>
            </div>
          </section>
        </div>
      </div>
      <NavigationShortcuts />
    </div>
  );
}
