// Beavle legal text, adapted from a Termly export. Have it reviewed before publishing.
export function CookiePolicyContent() {
  return <div className="legal-doc" dangerouslySetInnerHTML={{ __html: COOKIE_HTML }} />;
}

const COOKIE_HTML = `
      <div data-custom-class="body">
      <div><h1>COOKIE POLICY</h1></div><div><span data-custom-class="subtitle">Last updated September 1, 2026</span></div><div><br></div>
      <div></div>

      <div><span data-custom-class="body_text">This Cookie Policy explains how Beavle ("<strong>Company</strong>," "<strong>we</strong>," "<strong>us</strong>," and "<strong>our</strong>") uses cookies and similar technologies to recognize you when you visit our website at <a target="_blank" data-custom-class="link" href="https://beavle.com">https://beavle.com</a> or use our application at <a target="_blank" data-custom-class="link" href="https://app.beavle.com">https://app.beavle.com</a> (together, the "<strong>Services</strong>"). It explains what these technologies are and why we use them, as well as your rights to control our use of them.</span></div><div><br></div>
      <div><span data-custom-class="body_text">In some cases we may use cookies to collect personal information, or that becomes personal information if we combine it with other information.</span></div><div><br></div>

      <div><strong><span data-custom-class="heading_1"><h2>What are cookies?</h2></span></strong>
      <div><span data-custom-class="body_text">Cookies are small data files that are placed on your computer or mobile device when you visit a website. Cookies are widely used by website owners in order to make their websites work, or to work more efficiently, as well as to provide reporting information.</span></div><div><br></div>
      <div><span data-custom-class="body_text">Cookies set by the website owner (in this case, Beavle) are called "first-party cookies." Cookies set by parties other than the website owner are called "third-party cookies." Third-party cookies enable third-party features or functionality to be provided on or through the Services (e.g., analytics, session recording, and interactive content). The parties that set these third-party cookies can recognize your computer both when it visits the Services in question and also when it visits certain other websites.</span></div>
      </div><div><br></div>

      <div><strong><span data-custom-class="heading_1"><h2>Why do we use cookies?</h2></span></strong>
      <div><span data-custom-class="body_text">We use first- and third-party cookies for several reasons. Some cookies are required for technical reasons in order for our Services to operate, and we refer to these as "essential" or "strictly necessary" cookies. Other cookies enable us to track and understand how our Services are used, so we can improve them. Third parties serve cookies through our Services for analytics and behavioral-analytics purposes. This is described in more detail below.</span></div>
      </div><div><br></div>

      <div><strong><span data-custom-class="heading_1"><h2>How can I control cookies?</h2></span></strong>
      <div><span data-custom-class="body_text">You have the right to decide whether to accept or reject cookies. You can block or delete cookies in your browser settings.</span></div><div><br></div>
      <div><span data-custom-class="body_text">If you choose to reject non-essential cookies, you may still use the Services, though your access to some functionality and areas of the Services may be restricted. You may also set or amend your web browser controls to accept or refuse cookies.</span></div><div><br></div>
      <div><span data-custom-class="body_text">The specific types of first- and third-party cookies served through the Services and the purposes they perform are described below (please note that the specific cookies served may vary depending on which part of the Services you visit).</span></div>
      </div><div><br></div>

      <div><span data-custom-class="heading_2"><h3>Strictly necessary cookies</h3></span></div>
      <div><span data-custom-class="body_text">These cookies are essential to provide you with the Services and to use some of its features, such as staying logged in to your account. Because these cookies are strictly necessary to deliver the Services, you cannot refuse them.</span></div>
      <div class="cookie-entry">
        <div><strong>Name:</strong> sb-access-token / sb-refresh-token</div>
        <div><strong>Purpose:</strong> Keeps you signed in to your Beavle account and maintains your session while using iDRAW.</div>
        <div><strong>Provider:</strong> .app.beavle.com</div>
        <div><strong>Service:</strong> Supabase Auth</div>
        <div><strong>Type:</strong> http_cookie</div>
        <div><strong>Expires in:</strong> Session / up to 7 days</div>
      </div>

      <div><span data-custom-class="heading_2"><h3>Local storage and service workers</h3></span></div>
      <div><span data-custom-class="body_text">In addition to cookies, our Services use a service worker — a small script your browser runs in the background — to enable "Add to Home Screen" / app installation on supported devices. This does not currently store any of your content offline or track your activity; it only allows your device to recognize the Services as an installable app. If we later add offline functionality, we will update this section to describe what is cached locally on your device.</span></div>

      <div><span data-custom-class="heading_2"><h3>Analytics and customization cookies</h3></span></div>
      <div><span data-custom-class="body_text">These cookies collect information that is used either in aggregate form to help us understand how our Services are being used, or to help us understand and improve the user experience.</span></div>
      <div class="cookie-entry">
        <div><strong>Name:</strong> _ga</div>
        <div><strong>Purpose:</strong> Records a particular ID used to come up with data about website usage by the user.</div>
        <div><strong>Provider:</strong> .beavle.com</div>
        <div><strong>Service:</strong> Google Analytics</div>
        <div><strong>Type:</strong> http_cookie</div>
        <div><strong>Expires in:</strong> 1 year 1 month 4 days</div>
      </div>
      <div class="cookie-entry">
        <div><strong>Name:</strong> _ga_#</div>
        <div><strong>Purpose:</strong> Used to distinguish individual users by means of a randomly generated client identifier, which allows calculation of visits and sessions.</div>
        <div><strong>Provider:</strong> .beavle.com</div>
        <div><strong>Service:</strong> Google Analytics</div>
        <div><strong>Type:</strong> http_cookie</div>
        <div><strong>Expires in:</strong> 1 year 1 month 4 days</div>
      </div>
      <div><span data-custom-class="body_text">We also permit Google Analytics Remarketing, which uses these same cookies to help us understand how visitors who leave our Services without converting may later be shown relevant advertising elsewhere.</span></div>
      <div class="cookie-entry">
        <div><strong>Name:</strong> ph_*</div>
        <div><strong>Purpose:</strong> Records a unique identifier used to track page views and product usage. If you are signed in, this identifier is linked to your account (user ID and email) so your activity is attributed to your account rather than treated as anonymous.</div>
        <div><strong>Provider:</strong> .beavle.com</div>
        <div><strong>Service:</strong> PostHog, <a target="_blank" data-custom-class="link" href="https://posthog.com/privacy">View Service Privacy Policy</a></div>
        <div><strong>Type:</strong> http_cookie / html_local_storage</div>
        <div><strong>Expires in:</strong> 1 year</div>
      </div>

      <div><span data-custom-class="heading_2"><h3>Session recording and behavioral analytics cookies</h3></span></div>
      <div><span data-custom-class="body_text">These cookies let us understand how visitors interact with our Services (such as clicks, scrolling, and page navigation) so we can identify usability problems and improve the experience.</span></div>
      <div class="cookie-entry"><div><strong>Service:</strong> Microsoft Clarity</div><div><strong>Purpose:</strong> Heatmaps and recordings of how people move around pages.</div></div><div><br></div>
      <div class="cookie-entry"><div><strong>Service:</strong> Microsoft Advertising (Bing)</div><div><strong>Purpose:</strong> Measures visits that come from Microsoft ads.</div></div><div><br></div>
      <div><strong><span data-custom-class="heading_1"><h2>How can I control cookies on my browser?</h2></span></strong>
      <div><span data-custom-class="body_text">As the means by which you can refuse cookies through your web browser controls vary from browser to browser, you should visit your browser's help menu for more information. The following is information about how to manage cookies on the most popular browsers:</span></div>
      <ul>
      <li><span data-custom-class="body_text"><a target="_blank" data-custom-class="link" href="https://support.google.com/accounts/answer/32050">Chrome</a></span></li>
      <li><span data-custom-class="body_text"><a target="_blank" data-custom-class="link" href="https://support.microsoft.com/en-us/microsoft-edge/delete-cookies-in-microsoft-edge-63947406-40ac-c3b8-57b9-2a946a29ae09">Edge</a></span></li>
      <li><span data-custom-class="body_text"><a target="_blank" data-custom-class="link" href="https://support.mozilla.org/en-US/kb/clear-cookies-and-site-data-firefox">Firefox</a></span></li>
      <li><span data-custom-class="body_text"><a target="_blank" data-custom-class="link" href="https://support.apple.com/guide/safari/manage-cookies-sfri11471/mac">Safari</a></span></li>
      <li><span data-custom-class="body_text"><a target="_blank" data-custom-class="link" href="https://help.opera.com/en/latest/web-preferences/#cookies">Opera</a></span></li>
      </ul>
      <div><span data-custom-class="body_text">In addition, most advertising networks offer you a way to opt out of targeted advertising. If you would like to find out more information, please visit:</span></div>
      <ul>
      <li><span data-custom-class="body_text"><a target="_blank" data-custom-class="link" href="http://www.aboutads.info/choices/">Digital Advertising Alliance</a></span></li>
      <li><span data-custom-class="body_text"><a target="_blank" data-custom-class="link" href="https://youradchoices.ca/">Digital Advertising Alliance of Canada</a></span></li>
      <li><span data-custom-class="body_text"><a target="_blank" data-custom-class="link" href="https://www.youronlinechoices.eu/">European Interactive Digital Advertising Alliance</a></span></li>
      </ul>
      </div><div><br></div>

      <div><strong><span data-custom-class="heading_1"><h2>What about other tracking technologies, like web beacons?</h2></span></strong>
      <div><span data-custom-class="body_text">Cookies are not the only way to recognize or track visitors to our Services. We may use other, similar technologies from time to time, like web beacons (sometimes called "tracking pixels" or "clear gifs"). These are tiny graphics files that contain a unique identifier that enables us to recognize when someone has visited our Services or opened an email including them. This allows us, for example, to monitor traffic patterns from one page to another, to understand whether you have come to our Services from an online advertisement displayed on a third-party website, to improve performance, and to measure the success of email marketing campaigns. In many instances, these technologies are reliant on cookies to function properly, and so declining cookies will impair their functioning.</span></div>
      </div><div><br></div>

      <div><strong><span data-custom-class="heading_1"><h2>Do you serve targeted advertising?</h2></span></strong>
      <div><span data-custom-class="body_text">Third parties may serve cookies on your computer or mobile device to serve advertising through our Services. These companies may use information about your visits to this and other websites in order to provide relevant advertisements about goods and services that you may be interested in. They may also employ technology used to measure the effectiveness of advertisements. The information collected through this process does not enable us or them to identify your name, contact details, or other details that directly identify you unless you choose to provide these.</span></div>
      </div><div><br></div>

      <div><strong><span data-custom-class="heading_1"><h2>How often will you update this Cookie Policy?</h2></span></strong>
      <div><span data-custom-class="body_text">We may update this Cookie Policy from time to time in order to reflect, for example, changes to the cookies we use or for other operational, legal, or regulatory reasons. Please therefore revisit this Cookie Policy regularly to stay informed about our use of cookies and related technologies.</span></div><div><br></div>
      <div><span data-custom-class="body_text">The date at the top of this Cookie Policy indicates when it was last updated.</span></div>
      </div><div><br></div>

      <div><strong><span data-custom-class="heading_1"><h2>Where can I get further information?</h2></span></strong>
      <div><span data-custom-class="body_text">If you have any questions about our use of cookies or other technologies, please email us at <a target="_blank" data-custom-class="link" href="mailto:hello@beavle.com">hello@beavle.com</a> or by post to:</span></div><div><br></div>
      <div><span data-custom-class="body_text">Beavle</span></div>
      <div><span data-custom-class="body_text">Setraco extension, gwarinpa</span></div>
      <div><span data-custom-class="body_text">Gwarinpa, Federal Capital Territory 900108</span></div>
      <div><span data-custom-class="body_text">Nigeria</span></div>
      </div>
      <br><div><span data-custom-class="body_text">This Cookie Policy was created using Termly's </span><a href="https://termly.io/products/cookie-consent-manager/" target="_blank" rel="noopener external" data-custom-class="link">Cookie Consent Manager</a><span data-custom-class="body_text">, with sections added and corrected by hand for accuracy, see the notes in CookiePolicyContent.tsx.</span></div>`;
