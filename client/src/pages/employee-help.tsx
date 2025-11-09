import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Clock, 
  LogIn, 
  Calendar, 
  Briefcase, 
  DollarSign, 
  MapPin,
  HelpCircle,
  ChevronRight,
  CheckCircle2
} from "lucide-react";
import { Link } from "wouter";

export default function EmployeeHelpPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-2">
            <Link href="/employee/dashboard">
              <Button variant="ghost" size="sm" data-testid="button-back-dashboard">
                ← Back to Dashboard
              </Button>
            </Link>
          </div>
          <h1 className="text-4xl font-bold">Employee Help Guide</h1>
          <p className="text-muted-foreground mt-2">
            Everything you need to know about using TimeClock Kit
          </p>
          <Badge variant="secondary" className="mt-3" data-testid="badge-last-updated">
            Last Updated: November 9, 2025
          </Badge>
        </div>

        {/* Quick Start vs Full Guide Tabs */}
        <Tabs defaultValue="quickstart" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="quickstart" data-testid="tab-quickstart">Quick Start</TabsTrigger>
            <TabsTrigger value="reference" data-testid="tab-reference">Full Reference</TabsTrigger>
          </TabsList>

          {/* Quick Start Guide */}
          <TabsContent value="quickstart" className="space-y-6 mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2 className="h-5 w-5 text-primary" />
                  Get Started in 3 Steps
                </CardTitle>
                <CardDescription>
                  Follow these simple steps to start tracking your time
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Step 1 */}
                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                    1
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg mb-2">Log In</h3>
                    <p className="text-muted-foreground mb-2">
                      Use your 4-digit PIN to log into your employee dashboard at the kiosk or from any web browser.
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Don't have a PIN? Contact your administrator to get set up.
                    </p>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                    2
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg mb-2">Clock In & Out</h3>
                    <p className="text-muted-foreground mb-2">
                      Tap "Clock In" when you start your shift and "Clock Out" when you finish.
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Your hours are automatically tracked and calculated in real-time.
                    </p>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="flex gap-4">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold">
                    3
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg mb-2">View Your Hours</h3>
                    <p className="text-muted-foreground mb-2">
                      Check your dashboard to see hours worked today, this week, and for the current pay period.
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Scroll down to see your recent punch history and verify everything is correct.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Common Tasks */}
            <Card>
              <CardHeader>
                <CardTitle>Common Tasks</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-start gap-3 p-3 rounded-lg hover-elevate">
                  <Briefcase className="h-5 w-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">Selecting a Job</p>
                    <p className="text-sm text-muted-foreground">
                      If your workplace uses job tracking, select your job/position when clocking in or out (depending on your company's settings).
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-lg hover-elevate">
                  <DollarSign className="h-5 w-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">Viewing Gross Pay</p>
                    <p className="text-sm text-muted-foreground">
                      If your administrator has configured pay rates, you'll see estimated gross pay on your dashboard.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 rounded-lg hover-elevate">
                  <MapPin className="h-5 w-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">Geolocation</p>
                    <p className="text-sm text-muted-foreground">
                      At kiosks with geofencing enabled, you'll need to allow location access to clock in/out. Portal punching doesn't require location.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Full Reference Guide */}
          <TabsContent value="reference" className="space-y-6 mt-6">
            {/* Login Section */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <LogIn className="h-5 w-5" />
                  Logging In
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Using Your PIN</h4>
                  <p className="text-muted-foreground mb-2">
                    Your administrator will provide you with a 4-digit PIN for authentication. Keep this PIN secure and don't share it with others.
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Enter your PIN at any kiosk or on the employee login page</li>
                    <li>You'll be logged in to your employee dashboard</li>
                    <li>Your session stays active for 24 hours</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Access Methods</h4>
                  <p className="text-muted-foreground mb-2">You can access the system in two ways:</p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li><strong>Kiosk Mode:</strong> Use the dedicated time clock terminal at your workplace</li>
                    <li><strong>Web Portal:</strong> Log in from any web browser to view your dashboard and clock in/out</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Face Recognition (Optional)</h4>
                  <p className="text-muted-foreground">
                    If your company has enabled face recognition, you may be able to clock in/out using facial authentication at kiosks. Your administrator will help you enroll your face template.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Clocking In/Out */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  Clocking In & Out
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Basic Clock Operations</h4>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li><strong>Clock In:</strong> Tap the "Clock In" button when you arrive for your shift</li>
                    <li><strong>Clock Out:</strong> Tap the "Clock Out" button when your shift ends</li>
                    <li><strong>Status:</strong> Your current status (Clocked In / Clocked Out) is always visible at the top</li>
                    <li><strong>Automatic Rounding:</strong> All punch times are automatically rounded to the nearest 15 minutes</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Time Rounding Rules</h4>
                  <p className="text-muted-foreground mb-2">
                    To ensure fair and consistent time tracking, all punches are rounded:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>8:07 AM → 8:00 AM</li>
                    <li>8:08 AM → 8:15 AM</li>
                    <li>8:22 AM → 8:15 AM</li>
                    <li>8:23 AM → 8:30 AM</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Portal vs. Kiosk Punching</h4>
                  <p className="text-muted-foreground mb-2">
                    <strong>Kiosk:</strong> May require geolocation verification if your site has geofencing enabled.
                  </p>
                  <p className="text-muted-foreground">
                    <strong>Web Portal:</strong> Allows clocking in/out from anywhere without geolocation requirements.
                  </p>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Important Notes</h4>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>You must clock in before you can clock out (and vice versa)</li>
                    <li>If you see an error, check your current status and try again</li>
                    <li>Contact your administrator if you forgot to clock in or out</li>
                  </ul>
                </div>
              </CardContent>
            </Card>

            {/* Job Selection */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Briefcase className="h-5 w-5" />
                  Job Selection & Tracking
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Understanding Job Tracking</h4>
                  <p className="text-muted-foreground mb-2">
                    Your company may track which job or position you're working on. There are three possible modes:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-2 ml-4">
                    <li><strong>No Job Tracking:</strong> Simply clock in/out without selecting a job</li>
                    <li><strong>Select at Punch:</strong> Choose your job when clocking in or out</li>
                    <li><strong>Job Switching:</strong> Switch between jobs while clocked in without clocking out</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">How to Select a Job</h4>
                  <p className="text-muted-foreground mb-2">
                    If job tracking is enabled:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>A dropdown menu will appear on your clock in/out screen</li>
                    <li>Select the job or position you're working on</li>
                    <li>Then click "Clock In" or "Clock Out"</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Switching Jobs (If Enabled)</h4>
                  <p className="text-muted-foreground mb-2">
                    If your company uses job switching mode:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>While clocked in, you can select a different job from the dropdown</li>
                    <li>Click "Switch Job" to change to the new position</li>
                    <li>The system automatically clocks you out of the old job and into the new one</li>
                    <li>Your hours are tracked separately for each job</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Viewing Hours by Job</h4>
                  <p className="text-muted-foreground">
                    Your dashboard shows a breakdown of hours worked per job for the current pay period. This helps you see how your time is distributed across different positions.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Viewing Hours */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Understanding Your Hours
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Dashboard Overview</h4>
                  <p className="text-muted-foreground mb-2">
                    Your employee dashboard displays hours in three time periods:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li><strong>Today:</strong> Hours worked so far today</li>
                    <li><strong>This Week:</strong> Total hours for the current week (usually Sunday-Saturday)</li>
                    <li><strong>Pay Period:</strong> Hours for your current pay period (varies by company)</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">How Hours Are Calculated</h4>
                  <p className="text-muted-foreground mb-2">
                    The system automatically calculates hours based on paired IN/OUT punches:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Only completed shifts (with both IN and OUT punches) count toward your total</li>
                    <li>If you're currently clocked in, those hours don't appear yet</li>
                    <li>All times are rounded to the nearest 15 minutes</li>
                    <li>Hours are displayed with 2 decimal places (e.g., 8.25 hours = 8 hours 15 minutes)</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Overtime Calculation (Weekly Periods)</h4>
                  <p className="text-muted-foreground mb-2">
                    If your company uses weekly pay periods and has configured pay rates, overtime is calculated automatically:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>First 40 hours per week = regular pay rate</li>
                    <li>Hours beyond 40 = 1.5x overtime rate</li>
                    <li>Overtime breakdown is shown separately on your dashboard</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Recent Punch History</h4>
                  <p className="text-muted-foreground">
                    Scroll down to see your complete punch history for the current pay period. This shows every clock in/out with exact times and associated jobs (if applicable).
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Pay Information */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <DollarSign className="h-5 w-5" />
                  Pay Rates & Gross Pay
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Viewing Gross Pay Estimates</h4>
                  <p className="text-muted-foreground mb-2">
                    If your administrator has configured pay rates, your dashboard will show estimated gross pay:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li>Gross pay = hours worked × hourly rate</li>
                    <li>Shown for today, this week, and the pay period</li>
                    <li>Includes overtime calculations when applicable</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Understanding Pay Rates</h4>
                  <p className="text-muted-foreground mb-2">
                    Pay rates may vary based on:
                  </p>
                  <ul className="list-disc list-inside text-muted-foreground space-y-1 ml-4">
                    <li><strong>Employee Rate:</strong> Your default hourly rate</li>
                    <li><strong>Job-Specific Rate:</strong> Some positions may have different pay rates</li>
                    <li>The system automatically uses the correct rate for each job</li>
                  </ul>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Important Notes</h4>
                  <p className="text-muted-foreground">
                    Gross pay shown is an estimate only. Your actual paycheck may include deductions, taxes, bonuses, or other adjustments. Contact your payroll department for official pay information.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Troubleshooting */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <HelpCircle className="h-5 w-5" />
                  Troubleshooting & FAQs
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <h4 className="font-semibold mb-2">Common Issues</h4>
                  <div className="space-y-3">
                    <div>
                      <p className="font-medium text-sm">I forgot to clock in or out</p>
                      <p className="text-muted-foreground text-sm">
                        Contact your administrator immediately. They can manually add or edit punches for you.
                      </p>
                    </div>

                    <div>
                      <p className="font-medium text-sm">My hours look incorrect</p>
                      <p className="text-muted-foreground text-sm">
                        Check your punch history to verify all IN/OUT pairs are correct. Remember that only completed shifts count toward totals. Contact your administrator if you see errors.
                      </p>
                    </div>

                    <div>
                      <p className="font-medium text-sm">I can't clock in (geofencing error)</p>
                      <p className="text-muted-foreground text-sm">
                        Make sure you're within the allowed area for your site and that location permissions are enabled. If you're at the correct location but still can't clock in, contact your administrator.
                      </p>
                    </div>

                    <div>
                      <p className="font-medium text-sm">The clock says I'm clocked in but I'm not</p>
                      <p className="text-muted-foreground text-sm">
                        You may have an unpaired IN punch from a previous shift. Contact your administrator to correct the punch history.
                      </p>
                    </div>

                    <div>
                      <p className="font-medium text-sm">I don't see gross pay estimates</p>
                      <p className="text-muted-foreground text-sm">
                        Pay rates may not be configured for your account. Contact your administrator if you believe pay rates should be visible.
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="font-semibold mb-2">Getting Help</h4>
                  <p className="text-muted-foreground">
                    For any issues not covered here, contact your administrator or supervisor. They have access to tools to correct punches, update your information, and troubleshoot problems.
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
