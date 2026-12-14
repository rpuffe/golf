using System;
using Microsoft.Web.WebView2.Core;
using Windows.UI.Core;
using Windows.UI.Xaml;
using Windows.UI.Xaml.Controls;

namespace GolfXbox
{
    public sealed partial class MainPage : Page
    {
        // The one place the site address lives. The game switches to its TV layout
        // by itself when it sees a controller (or "Xbox" in the user agent).
        private const string SiteUrl = "https://golf.fd.robertpuffe.com";

        private enum State { Loading, Playing, Unreachable }

        public MainPage()
        {
            InitializeComponent();

            // The game uses B itself; never let it close the app.
            SystemNavigationManager.GetForCurrentView().BackRequested += (s, e) => e.Handled = true;

            Web.NavigationCompleted += OnNavigationCompleted;
            Loaded += async (s, e) => await StartAsync();
        }

        private async System.Threading.Tasks.Task StartAsync()
        {
            Show(State.Loading);
            try
            {
                await Web.EnsureCoreWebView2Async();
                Web.CoreWebView2.Navigate(SiteUrl);
            }
            catch (Exception)
            {
                // WebView2 runtime missing or failed to start.
                Show(State.Unreachable);
            }
        }

        private void OnNavigationCompleted(Microsoft.UI.Xaml.Controls.WebView2 sender, CoreWebView2NavigationCompletedEventArgs e)
        {
            Show(e.IsSuccess && e.HttpStatusCode < 400 ? State.Playing : State.Unreachable);
        }

        private async void TryAgain_Click(object sender, RoutedEventArgs e)
        {
            await StartAsync();
        }

        private void Show(State state)
        {
            Overlay.Visibility = state == State.Unreachable ? Visibility.Visible : Visibility.Collapsed;
            switch (state)
            {
                case State.Playing:
                    Web.Focus(FocusState.Programmatic);
                    break;
                case State.Unreachable:
                    TryAgain.Focus(FocusState.Programmatic);
                    break;
            }
        }
    }
}
