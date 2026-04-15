import { Shield, Mail } from 'lucide-react';

export default function PrivacyPolicyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 py-12">
      <div className="flex items-center gap-3 mb-8">
        <Shield className="w-8 h-8 text-amber-600" />
        <h1 className="text-3xl font-bold text-gray-900">Privacy Policy</h1>
      </div>

      <p className="text-sm text-gray-500 mb-8">Last updated: March 24, 2026</p>

      <div className="prose prose-gray max-w-none space-y-8">
        <section>
          <h2 className="text-xl font-semibold text-gray-800 mb-3">1. Introduction</h2>
          <p className="text-gray-600 leading-relaxed">
            AI Legal Guru ("we", "our", or "us") is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our website at ailegalguru.xappy.io, our iOS and Android mobile applications, and related services (collectively, the "Service").
          </p>
          <p className="text-gray-600 leading-relaxed mt-2">
            By using the Service, you agree to the collection and use of information in accordance with this policy.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gray-800 mb-3">2. Information We Collect</h2>

          <h3 className="text-lg font-medium text-gray-700 mt-4 mb-2">2.1 Information You Provide</h3>
          <ul className="list-disc list-inside text-gray-600 space-y-1">
            <li><strong>Account Information:</strong> Name, email address, and password when you create an account.</li>
            <li><strong>Sign in with Apple / Google:</strong> When you use third-party sign-in, we receive your name and email as authorized by you.</li>
            <li><strong>Chat Data:</strong> Questions and messages you send through our AI legal chat feature.</li>
            <li><strong>Documents:</strong> Information you provide when using our document template features.</li>
            <li><strong>Uploaded Files:</strong> Documents or images you upload for AI analysis.</li>
          </ul>

          <h3 className="text-lg font-medium text-gray-700 mt-4 mb-2">2.2 Information Collected Automatically</h3>
          <ul className="list-disc list-inside text-gray-600 space-y-1">
            <li><strong>Device Information:</strong> Device type, operating system, unique device identifiers, and mobile network information.</li>
            <li><strong>Usage Data:</strong> Pages visited, features used, time spent, and interaction patterns.</li>
            <li><strong>Analytics Data:</strong> We use Google Analytics (GA4) to collect anonymized usage statistics.</li>
            <li><strong>Push Notification Tokens:</strong> Device tokens for sending push notifications, if you opt in.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gray-800 mb-3">3. How We Use Your Information</h2>
          <ul className="list-disc list-inside text-gray-600 space-y-1">
            <li>To provide, maintain, and improve the Service.</li>
            <li>To process your legal queries using AI-powered analysis.</li>
            <li>To provide legal information across Indian law codes (BNS, IPC, Constitution, MVA, CrPC, BNSS, TPA, RERA).</li>
            <li>To offer multi-language support in 11 Indian languages.</li>
            <li>To send push notifications about updates or relevant legal information (with your consent).</li>
            <li>To generate documents based on templates you fill out.</li>
            <li>To analyze usage patterns and improve our AI responses.</li>
            <li>To detect, prevent, and address technical issues or abuse.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gray-800 mb-3">4. AI-Generated Content Disclaimer</h2>
          <p className="text-gray-600 leading-relaxed">
            Our Service uses artificial intelligence to provide legal information and analysis. AI-generated responses are for <strong>informational purposes only</strong> and do not constitute legal advice. We do not guarantee the accuracy, completeness, or applicability of AI-generated content. Always consult a qualified legal professional for specific legal matters.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gray-800 mb-3">5. Data Sharing and Disclosure</h2>
          <p className="text-gray-600 leading-relaxed">We do not sell your personal information. We may share your data with:</p>
          <ul className="list-disc list-inside text-gray-600 space-y-1 mt-2">
            <li><strong>AI Service Providers:</strong> Your chat queries and uploaded document content are processed by OpenAI's API (GPT-4o-mini model) to generate legal analysis and responses. Only your message text, document content, and language preference are sent to OpenAI — your name, email, account details, and device information are never shared. OpenAI does not use this data for model training. Data is transmitted via encrypted connection (TLS).</li>
            <li><strong>Authentication Providers:</strong> Firebase Authentication for secure sign-in (Google, Apple).</li>
            <li><strong>Analytics Providers:</strong> Google Analytics for anonymized usage data.</li>
            <li><strong>Legal Requirement:</strong> If required by law, regulation, or legal process.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gray-800 mb-3">6. Data Storage and Security</h2>
          <ul className="list-disc list-inside text-gray-600 space-y-1">
            <li>Your data is stored on secure servers with encryption in transit (TLS/SSL) and at rest.</li>
            <li>Chat sessions and messages are stored in a PostgreSQL database with access controls.</li>
            <li>Passwords are hashed and never stored in plain text.</li>
            <li>We implement industry-standard security measures, but no method of transmission over the Internet is 100% secure.</li>
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gray-800 mb-3">7. Data Retention</h2>
          <p className="text-gray-600 leading-relaxed">
            We retain your personal data for as long as your account is active or as needed to provide the Service. Chat history is retained to allow you to revisit past conversations. You may request deletion of your account and associated data at any time.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gray-800 mb-3">8. Your Rights</h2>
          <p className="text-gray-600 leading-relaxed">You have the right to:</p>
          <ul className="list-disc list-inside text-gray-600 space-y-1 mt-2">
            <li><strong>Access:</strong> Request a copy of your personal data.</li>
            <li><strong>Correction:</strong> Request correction of inaccurate data.</li>
            <li><strong>Deletion:</strong> Request deletion of your account and personal data.</li>
            <li><strong>Withdraw Consent:</strong> Opt out of push notifications or analytics at any time.</li>
            <li><strong>Data Portability:</strong> Request your data in a machine-readable format.</li>
          </ul>
          <p className="text-gray-600 leading-relaxed mt-2">
            To exercise any of these rights, please contact us using the information below.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gray-800 mb-3">9. Children's Privacy</h2>
          <p className="text-gray-600 leading-relaxed">
            Our Service is not directed to individuals under the age of 18. We do not knowingly collect personal information from children. If you become aware that a child has provided us with personal data, please contact us and we will take steps to delete such information.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gray-800 mb-3">10. Third-Party Links</h2>
          <p className="text-gray-600 leading-relaxed">
            The Service may contain links to third-party websites or services, including lawyer profiles and external legal resources. We are not responsible for the privacy practices of these third parties. We encourage you to review their privacy policies.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gray-800 mb-3">11. Changes to This Policy</h2>
          <p className="text-gray-600 leading-relaxed">
            We may update this Privacy Policy from time to time. We will notify you of any changes by posting the new Privacy Policy on this page and updating the "Last updated" date. Continued use of the Service after changes constitutes acceptance of the revised policy.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-gray-800 mb-3">12. Contact Us</h2>
          <p className="text-gray-600 leading-relaxed">
            If you have any questions about this Privacy Policy or wish to exercise your data rights, please contact us:
          </p>
          <div className="mt-3 flex items-center gap-2 text-gray-600">
            <Mail className="w-5 h-5 text-amber-600" />
            <a href="mailto:support@xappy.io" className="text-amber-600 hover:text-amber-700 underline">
              support@xappy.io
            </a>
          </div>
          <p className="text-gray-600 mt-2">
            Website: <a href="https://ailegalguru.xappy.io" className="text-amber-600 hover:text-amber-700 underline">https://ailegalguru.xappy.io</a>
          </p>
        </section>
      </div>
    </div>
  );
}
