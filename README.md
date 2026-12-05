# KingsNet-WIFI

Voucher Management — Manual Entry Only

The WiFi vouchers will be created outside this application.

Do NOT build a voucher-generation system.

The admin will manually enter an existing WiFi voucher/code when creating a subscription.

When adding a subscriber, provide these fields:

Customer Name

Phone Number

WiFi Voucher / Access Code

Subscription Start Date

Subscription Duration — default 28 days

The voucher/access code must be stored against that customer's subscription record.

New Subscription Workflow

The workflow should be:

Admin clicks Add Subscriber.

Admin enters the customer's name.

Admin enters the customer's phone number.

Admin manually enters the WiFi voucher/access code. I have the vouchers  in stock. and must be Issued to the customer when registred

Admin selects the subscription start date.

System automatically calculates the expiry date as 28 days from the start date.

System saves the subscription.

System sends the voucher/access code to the customer's phone by SMS.

System records the SMS transaction.

The system starts tracking the 28-day subscription period.

Voucher Display

On the subscriber record, display:

Customer: John Mensah
Phone: 024XXXXXXX
Voucher: ABC123456
Start Date: 08/08/2026
Expiry Date: 05/09/2026
Status: Active
Days Remaining: 28

The admin should be able to copy the voucher easily.

Voucher History

Do not overwrite vouchers when a customer renews.

Each subscription should retain the voucher that was assigned to it.

For example:

Customer: John Mensah

VoucherStart DateExpiry DateStatusABC12301/06/202628/06/2026ExpiredXYZ45629/06/202626/07/2026ExpiredQWE78927/07/202623/08/2026Active

This allows me to see exactly which voucher was given to the customer during each subscription period.

Important

The application must not attempt to connect to or manage my WiFi system.

It only records manually entered vouchers and subscription information.

The core workflow is:

Manually enter voucher → Assign to customer → Send voucher by SMS → Track 28 days → Send expiry reminders → Record renewal

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://kingsnetinternet.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/2a4104a3-ffd4-4216-b77d-0de2d663f819).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
