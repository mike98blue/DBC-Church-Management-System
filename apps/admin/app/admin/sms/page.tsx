import { ActionForm } from '@/components/ActionForm';

export default function SmsPage() {
  return (
    <main>
      <h1>SMS</h1>
      <p className="notice">
        Simulated: no texting service is connected, so messages are not delivered.
      </p>
      <section>
        <ActionForm
          path="/api/v1/sms/send"
          submit="Simulate sending"
          success="Accepted by the simulator. No text was sent."
        >
          <label>
            Phone number
            <input name="to" type="tel" required maxLength={20} />
          </label>
          <label>
            Message
            <textarea name="body" required maxLength={1600} />
          </label>
        </ActionForm>
      </section>
    </main>
  );
}
